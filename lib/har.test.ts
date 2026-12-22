import assert from 'node:assert/strict';
import test from 'node:test';
import { readHar, toRaw, writeHar } from './har.ts';
import type { RawRequest } from './call.ts';
import { buildRegistry } from './schema.ts';
import { decodeConnect } from './connect.ts';
import { decodeGrpcWeb } from './grpc-web.ts';
import { decodeTrpc } from './trpc.ts';
import trpc from '../fixtures/trpc-v11.json' with { type: 'json' };
import trpcSuperjson from '../fixtures/trpc-v11-superjson.json' with { type: 'json' };
import connect from '../fixtures/connect.json' with { type: 'json' };
import grpcWeb from '../fixtures/grpc-web.json' with { type: 'json' };

const entry = {
  request: { method: 'POST', url: 'https://x.dev/demo.v1.UserService/GetUser', headers: [{ name: 'Content-Type', value: 'application/proto' }], postData: { text: '\b\u0007' } },
  response: { status: 200, headers: [{ name: 'Content-Type', value: 'application/proto' }], content: { size: 3, text: 'CAc=', encoding: 'base64' } },
  time: 12,
};

test('a HAR file gives its entries, and an entry maps to a raw request with its body', () => {
  const [read] = readHar(JSON.stringify({ log: { version: '1.2', entries: [entry, { not: 'an entry' }] } }));
  assert.deepEqual(toRaw(read!), {
    method: 'POST',
    url: 'https://x.dev/demo.v1.UserService/GetUser',
    status: 200,
    requestHeaders: { 'content-type': 'application/proto' },
    requestBody: '\b\u0007',
    responseHeaders: { 'content-type': 'application/proto' },
    responseBody: 'CAc=',
    responseEncoding: 'base64',
    responseDropped: false,
  });
});

test('an entry whose body was not saved is marked as dropped', () => {
  assert.equal(toRaw({ ...entry, response: { ...entry.response, content: { size: 3 } } }).responseDropped, true);
});

test('files that are not HAR say why', () => {
  assert.throws(() => readHar('nope'), /valid JSON/);
  assert.throws(() => readHar('{"entries":[]}'), /log\.entries/);
});

const roundTrip = (req: RawRequest, reveal = true) => toRaw(readHar(writeHar([{ req, time: 12 }], reveal, '2.0.0'))[0]!);

test('a saved HAR opens back into the same calls, binary bodies included', () => {
  const registry = buildRegistry([]).registry;
  const sets = [trpc, trpcSuperjson, connect, grpcWeb] as Record<string, RawRequest>[];
  for (const req of sets.flatMap((set) => Object.values(set))) {
    const again = roundTrip({ status: 200, ...req });
    assert.deepEqual(decodeTrpc(again) ?? decodeConnect(again, registry) ?? decodeGrpcWeb(again, registry), decodeTrpc(req) ?? decodeConnect(req, registry) ?? decodeGrpcWeb(req, registry), req.url);
  }
});

test('a dropped response body stays dropped after a save', () => {
  assert.equal(roundTrip({ ...trpc['single-query'], responseBody: '', responseDropped: true }).responseDropped, true);
});

test('a save masks secrets in headers, bodies and JSON query inputs unless they are shown', () => {
  const req: RawRequest = {
    method: 'POST',
    url: `https://x.dev/api/trpc/login?input=${encodeURIComponent('{"user":"ada","password":"hunter22"}')}&token=abc123`,
    requestHeaders: { authorization: 'Bearer abcdefghijkl', 'content-type': 'application/json' },
    requestBody: '{"user":"ada","password":"hunter22"}',
    responseHeaders: { 'set-cookie': 'sid=1' },
    responseBody: '{"result":{"data":{"session":"s3cr3t"}}}',
  };
  const masked = JSON.stringify(roundTrip(req, false));
  for (const secret of ['hunter22', 'abcdefghijkl', 'abc123', 's3cr3t', 'sid=1']) assert.ok(!masked.includes(secret), secret);
  assert.ok(masked.includes('ada'));
  const shown = roundTrip(req, true);
  assert.equal(shown.url, req.url);
  assert.equal(shown.requestBody, req.requestBody);
});

test('WebSocket messages in a HAR file become frames, and saving writes them back', () => {
  const started = '2026-12-22T10:00:00.000Z';
  const socketEntry = {
    request: { method: 'GET', url: 'ws://localhost:3000/' },
    response: { status: 101 },
    time: 0,
    startedDateTime: started,
    _webSocketMessages: [
      { type: 'send' as const, time: 1797933600.005, opcode: 1, data: '{"id":1,"method":"query","params":{"path":"greet","input":{"password":"hunter2"}}}' },
      { type: 'receive' as const, time: 1797933600.012, opcode: 2, data: 'binary' },
    ],
  };
  const raw = toRaw(socketEntry);
  assert.equal(raw.frames?.length, 1);
  assert.equal(raw.frames?.[0]?.direction, 'send');
  assert.ok(Math.abs((raw.frames?.[0]?.at ?? 0) - 5) < 0.01);

  const [saved] = readHar(writeHar([{ req: raw, time: 12, started }], false, 'test'));
  const [message] = saved!._webSocketMessages!;
  assert.equal(message?.type, 'send');
  assert.ok(!message?.data.includes('hunter2'));
  assert.equal(toRaw(saved!).frames?.length, 1);
});
