import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Call, RawRequest } from './call.ts';
import { replayScript, withInput } from './replay.ts';
import { decodeTrpc } from './trpc.ts';
import { decodeConnect } from './connect.ts';
import { decodeGrpcWeb } from './grpc-web.ts';
import { buildRegistry } from './schema.ts';
import trpc from '../fixtures/trpc-v11.json' with { type: 'json' };
import trpcSuperjson from '../fixtures/trpc-v11-superjson.json' with { type: 'json' };
import connect from '../fixtures/connect.json' with { type: 'json' };
import grpcWeb from '../fixtures/grpc-web.json' with { type: 'json' };
import grpcWebText from '../fixtures/grpc-web-text.json' with { type: 'json' };

function sent(req: RawRequest) {
  let args: [string, RequestInit] | undefined;
  new Function('fetch', replayScript(req))((url: string, init: RequestInit) => {
    args = [url, init];
    return Promise.resolve();
  });
  return args!;
}

const trpcCall = (procedure: string): Call => ({ protocol: 'trpc', procedure });

test('resend repeats the method, URL, headers and text body', () => {
  const req: RawRequest = {
    ...trpc['batch-mutation'],
    requestHeaders: { ':authority': 'x.dev', 'content-type': 'application/json', authorization: 'Bearer abc', cookie: 'sid=1', 'Content-Length': '9' },
  };
  const [url, init] = sent(req);
  assert.equal(url, req.url);
  assert.equal(init.method, 'POST');
  assert.deepEqual(init.headers, { 'content-type': 'application/json', authorization: 'Bearer abc' });
  assert.equal(init.body, req.requestBody);
});

test('a GET is resent without a body', () => {
  assert.equal(sent(trpc['batch-3-queries'])[1].body, undefined);
});

test('a binary gRPC-web body is resent as the same bytes', () => {
  const req = grpcWeb['unary-binary'] as RawRequest;
  const body = sent(req)[1].body as Uint8Array;
  assert.ok(body instanceof Uint8Array);
  assert.deepEqual([...body], [...req.requestBody!].map((c) => c.charCodeAt(0)));
});

test('editing one call of a tRPC batch sends it alone with the new input', () => {
  const edited = withInput(trpc['batch-3-queries'], trpcCall('user.byId'), 1, 8)!;
  const url = new URL(edited.url);
  assert.equal(url.pathname, '/api/trpc/user.byId');
  assert.equal(url.searchParams.get('batch'), null);
  assert.equal(url.searchParams.get('input'), '8');
  assert.deepEqual(decodeTrpc({ ...edited, responseBody: '{"result":{"data":{"id":8,"name":"Ada"}}}' }), [
    { protocol: 'trpc', procedure: 'user.byId', input: 8, output: { id: 8, name: 'Ada' }, error: undefined },
  ]);
});

test('a tRPC input sent through superjson stays wrapped', () => {
  const edited = withInput(trpcSuperjson['batch-3-queries'], trpcCall('greet'), 0, { name: 'Grace' })!;
  assert.deepEqual(JSON.parse(new URL(edited.url).searchParams.get('input')!), { json: { name: 'Grace' } });
});

test('a tRPC mutation puts the new input in the body', () => {
  const edited = withInput(trpc['batch-mutation'], trpcCall('add'), 0, { a: 4, b: 5 })!;
  assert.equal(new URL(edited.url).search, '');
  assert.equal(edited.requestBody, '{"a":4,"b":5}');
});

const { registry } = buildRegistry([{ name: 'demo.proto', text: readFileSync(new URL('../demo/demo.proto', import.meta.url), 'utf8') }]);
const rpcCall = (protocol: Call['protocol'], method: string): Call => ({ protocol, procedure: `demo.v1.UserService/${method}` });
const inputOf = (req: RawRequest, decode: typeof decodeConnect) => decode({ ...req, responseBody: '', status: 200 }, registry)?.[0]?.input;

test('Connect calls are re-encoded with the new input', () => {
  const cases: [keyof typeof connect, string, unknown][] = [
    ['unary-json', 'GetUser', { id: 9 }],
    ['unary-binary', 'GetUser', { id: 9 }],
    ['unary-get', 'GetUser', { id: 9 }],
    ['stream-json', 'ListUsers', { limit: 5 }],
    ['stream-binary', 'ListUsers', { limit: 5 }],
  ];
  for (const [name, method, input] of cases) {
    const edited = withInput(connect[name] as RawRequest, rpcCall('connect', method), 0, input, registry)!;
    assert.deepEqual(inputOf(edited, decodeConnect), input, name);
  }
});

test('gRPC-web calls are re-encoded with the new input', () => {
  const cases: [RawRequest, string, unknown][] = [
    [grpcWeb['unary-binary'] as RawRequest, 'GetUser', { id: 300 }],
    [grpcWeb['unary-json'] as RawRequest, 'GetUser', { id: 300 }],
    [grpcWeb['stream-binary'] as RawRequest, 'ListUsers', { limit: 5 }],
    [grpcWebText['unary-text'] as RawRequest, 'GetUser', { id: 300 }],
  ];
  for (const [req, method, input] of cases) {
    const edited = withInput(req, rpcCall('grpc-web', method), 0, input, registry)!;
    assert.deepEqual(inputOf(edited, decodeGrpcWeb), input, req.url);
  }
});

test('a re-encoded binary body is sent as bytes', () => {
  const edited = withInput(grpcWeb['unary-binary'] as RawRequest, rpcCall('grpc-web', 'GetUser'), 0, { id: 300 }, registry)!;
  assert.deepEqual([...(sent(edited)[1].body as Uint8Array)], [0, 0, 0, 0, 3, 8, 0xac, 0x02]);
});

test('a binary Connect GET carries the message as base64url', () => {
  const req = { ...connect['unary-get'], url: 'http://localhost:3000/demo.v1.UserService/GetUser?connect=v1&encoding=proto&base64=1&message=CAc' } as RawRequest;
  const url = new URL(withInput(req, rpcCall('connect', 'GetUser'), 0, { id: 300 }, registry)!.url);
  assert.equal(url.searchParams.get('message'), 'CKwC');
  assert.equal(url.searchParams.get('base64'), '1');
});

test('binary calls need a schema, and an input that fits it', () => {
  const call = rpcCall('grpc-web', 'GetUser');
  assert.equal(withInput(grpcWeb['unary-binary'] as RawRequest, call, 0, { id: 9 }), null);
  assert.equal(withInput(grpcWeb['unary-binary'] as RawRequest, { ...call, inferred: true }, 0, { id: 9 }, registry), null);
  assert.equal(withInput(connect['unary-binary'] as RawRequest, rpcCall('connect', 'GetUser'), 0, { id: 9 }), null);
  assert.throws(() => withInput(grpcWeb['unary-binary'] as RawRequest, call, 0, { nope: 1 }, registry));
});
