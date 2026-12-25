import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import connect from '../fixtures/connect.json' with { type: 'json' };
import grpcWeb from '../fixtures/grpc-web.json' with { type: 'json' };
import { adaJson, adaTree } from '../fixtures/users.ts';
import type { RawRequest } from './call.ts';
import { decodeConnect } from './connect.ts';
import { utf8 } from './envelope.ts';
import { fromLatin1 } from './bytes.ts';
import { decodeGrpcWeb } from './grpc-web.ts';
import { readHar, toRaw, writeHar } from './har.ts';
import { applyLive, claimHar, liveSource, rpcStreamFormat, type LiveEvent, type LiveRecord } from './live.ts';
import { readableBody } from './rpc-stream.ts';
import { buildRegistry } from './schema.ts';

const { registry } = buildRegistry([{ name: 'demo.proto', text: readFileSync(new URL('../demo/demo.proto', import.meta.url), 'utf8') }]);

type Fixture = Pick<RawRequest, 'method' | 'url' | 'requestBody' | 'responseBody'> & { requestHeaders: Record<string, string>; responseHeaders: Record<string, string> };

const envelope = (flag: number, payload: string) => {
  const bytes = utf8(payload);
  const head = new Uint8Array(5);
  head[0] = flag;
  new DataView(head.buffer).setUint32(1, bytes.length);
  return fromLatin1(head) + fromLatin1(bytes);
};

const startOf = ({ method, url, requestHeaders, requestBody, responseHeaders }: Omit<Fixture, 'responseBody'>, id = 'a', startedAt = '2026-12-25T10:00:00.000Z'): LiveEvent => ({
  type: 'start', id, method, url, requestHeaders, requestBody, status: 200, responseHeaders, startedAt,
});

const open = (fixture: Omit<Fixture, 'responseBody'>) => {
  const records = new Map<string, LiveRecord>();
  const record = applyLive(records, startOf(fixture))!;
  const raw = () => {
    const { entry, content, encoding, streaming, timeline } = liveSource(record);
    return { ...toRaw(entry, content, encoding), streaming, timeline };
  };
  return { records, record, raw, send: (event: LiveEvent) => applyLive(records, event) };
};

test('Connect streams and binary or JSON gRPC-web are hooked, unary Connect and text mode are not', () => {
  assert.equal(rpcStreamFormat({ 'content-type': 'application/connect+proto' }), 'binary');
  assert.equal(rpcStreamFormat({ 'content-type': 'application/connect+json' }), 'json');
  assert.equal(rpcStreamFormat({ 'content-type': 'application/grpc-web+proto' }), 'binary');
  assert.equal(rpcStreamFormat({ 'content-type': 'application/grpc-web+json' }), 'json');
  assert.equal(rpcStreamFormat({ 'content-type': 'application/grpc-web-text' }), undefined);
  assert.equal(rpcStreamFormat({ 'content-type': 'application/proto' }), undefined);
  assert.equal(rpcStreamFormat({}), undefined);
});

for (const [name, fixture, decode] of [
  ['Connect', connect['stream-binary'], decodeConnect],
  ['gRPC-web', grpcWeb['stream-binary'], decodeGrpcWeb],
] as const) {
  test(`${name}: a message cut across chunks appears once whole, with its arrival time`, () => {
    const live = open(fixture);
    const body = atob(fixture.responseBody);
    const firstEnd = 5 + body.charCodeAt(4);

    live.send({ type: 'chunk', id: 'a', text: body.slice(0, firstEnd - 3), at: 10 });
    assert.equal(decode(live.raw(), registry)![0]!.events?.length, 0);
    assert.equal(decode(live.raw(), registry)![0]!.stream, 'open');

    live.send({ type: 'chunk', id: 'a', text: body.slice(firstEnd - 3, firstEnd + 2), at: 20 });
    assert.deepEqual(decode(live.raw(), registry)![0]!.events, [{ at: 20, data: adaJson(1) }]);
    assert.deepEqual(decode(live.raw())![0]!.events, [{ at: 20, data: adaTree(1) }]);

    live.send({ type: 'chunk', id: 'a', text: body.slice(firstEnd + 2), at: 30 });
    live.send({ type: 'end', id: 'a', at: 31 });
    const [call] = decode(live.raw(), registry)!;
    assert.deepEqual(call!.input, { limit: 2 });
    assert.deepEqual(call!.events, [{ at: 20, data: adaJson(1) }, { at: 30, data: adaJson(2) }]);
    assert.equal(call!.stream, 'ended');
  });

  test(`${name}: an aborted stream reads as stopped, a broken one as closed`, () => {
    for (const [stopped, state] of [[true, 'stopped'], [false, 'closed']] as const) {
      const live = open(fixture);
      const body = atob(fixture.responseBody);
      live.send({ type: 'chunk', id: 'a', text: body.slice(0, 5 + body.charCodeAt(4)), at: 10 });
      live.send({ type: 'end', id: 'a', at: 11, error: 'gone', stopped });
      const [call] = decode(live.raw(), registry)!;
      assert.equal(call!.stream, state);
      assert.equal(call!.events?.length, 1);
    }
  });
}

test('a live gRPC-web unary call waits, then reads as a plain call with or without a schema', () => {
  const live = open(grpcWeb['unary-binary']);
  assert.equal(decodeGrpcWeb(live.raw())![0]!.pending, true);
  live.send({ type: 'chunk', id: 'a', text: atob(grpcWeb['unary-binary'].responseBody), at: 5 });
  live.send({ type: 'end', id: 'a', at: 6 });
  for (const schemas of [undefined, registry]) {
    const [call] = decodeGrpcWeb(live.raw(), schemas)!;
    assert.equal(call!.pending, undefined);
    assert.equal(call!.events, undefined);
    assert.deepEqual(call!.output, schemas ? adaJson(7) : adaTree(7));
  }
});

test('a live JSON stream keeps non-ASCII text, its error, and masks secrets in a saved HAR', () => {
  const live = open({ ...connect['stream-json'], requestBody: envelope(0, '{"password":"hunter2"}') });
  const message = JSON.stringify({ name: 'Zoë', bio: 'é'.repeat(200) });
  live.send({ type: 'chunk', id: 'a', text: envelope(0, message), at: 5 });
  live.send({ type: 'chunk', id: 'a', text: envelope(2, '{"error":{"code":"resource_exhausted","message":"slow down"}}'), at: 9 });
  live.send({ type: 'end', id: 'a', at: 10 });
  const req = live.raw();
  const [call] = decodeConnect(req)!;
  assert.deepEqual(call!.events, [{ at: 5, data: JSON.parse(message) }]);
  assert.equal(call!.error?.code, 'RESOURCE_EXHAUSTED');
  assert.ok(readableBody(req, req.responseBody).includes('Zoë'));

  const saved = writeHar([{ req, time: 10 }], false, 'test');
  assert.ok(!saved.includes('hunter2'));
  const [reopened] = decodeConnect(toRaw(readHar(saved)[0]!))!;
  assert.deepEqual(reopened!.output, JSON.parse(message));
});

test('overlapping calls to one method claim the Network entry that started with them', () => {
  const records = new Map<string, LiveRecord>();
  const fixture = grpcWeb['stream-binary'];
  const first = applyLive(records, startOf(fixture, 'first', '2026-12-25T10:00:00.000Z'))!;
  const second = applyLive(records, startOf({ ...fixture, requestBody: '\0\0\0\0\x02\b\x01' }, 'second', '2026-12-25T10:00:02.000Z'))!;
  const har = (startedDateTime: string) => ({ request: { method: fixture.method, url: fixture.url, postData: { text: 'mangled' } }, response: { status: 200 }, time: 1, startedDateTime });
  assert.equal(claimHar(records, har('2026-12-25T10:00:01.998Z')), second);
  assert.equal(claimHar(records, har('2026-12-25T09:59:59.999Z')), first);
  assert.equal(liveSource(second).entry.request.postData?.text, '\0\0\0\0\x02\b\x01');
});
