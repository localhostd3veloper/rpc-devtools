import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Call, RawRequest } from './call.ts';
import { replayScript, withInput } from './replay.ts';
import { decodeTrpc } from './trpc.ts';
import trpc from '../fixtures/trpc-v11.json' with { type: 'json' };
import trpcSuperjson from '../fixtures/trpc-v11-superjson.json' with { type: 'json' };
import connect from '../fixtures/connect.json' with { type: 'json' };
import grpcWeb from '../fixtures/grpc-web.json' with { type: 'json' };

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

test('Connect JSON calls take a new input; binary calls and gRPC-web do not', () => {
  const call: Call = { protocol: 'connect', procedure: 'demo.v1.UserService/GetUser' };
  assert.equal(withInput(connect['unary-json'] as RawRequest, call, 0, { id: 9 })!.requestBody, '{"id":9}');
  assert.equal(new URL(withInput(connect['unary-get'] as RawRequest, call, 0, { id: 9 })!.url).searchParams.get('message'), '{"id":9}');
  assert.equal(withInput(connect['unary-binary'] as RawRequest, call, 0, { id: 9 }), null);
  assert.equal(withInput(grpcWeb['unary-binary'] as RawRequest, { ...call, protocol: 'grpc-web' }, 0, { id: 9 }), null);
});
