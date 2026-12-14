import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGrpcWeb } from './grpc-web.ts';
import type { Call } from './call.ts';
import { adaJson, frameHex } from '../fixtures/users.ts';
import fixtures from '../fixtures/grpc-web.json' with { type: 'json' };
import textFixtures from '../fixtures/grpc-web-text.json' with { type: 'json' };

const call = (fields: Partial<Call>, procedure = 'demo.v1.UserService/GetUser'): Call => ({
  protocol: 'grpc-web',
  procedure,
  input: undefined,
  output: undefined,
  error: undefined,
  ...fields,
});

test('binary unary call shows service, method and message bytes', () => {
  const [output] = frameHex(fixtures['unary-binary'].responseBody);
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-binary']), [call({ input: '08 07', output })]);
});

test('trailers-only error reads status and percent-encoded message; an empty message is all defaults', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-error']), [
    call({ input: {}, error: { code: 'NOT_FOUND', message: 'no user with id 0' } }),
  ]);
});

test('json mode survives the text decoding that mangles flag and length bytes', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-json']), [call({ input: { id: 7 }, output: adaJson(7) })]);
});

test('server stream shows every message', () => {
  const [first, second] = frameHex(fixtures['stream-binary'].responseBody);
  assert.deepEqual(decodeGrpcWeb(fixtures['stream-binary']), [
    call({ input: '08 02', output: [first, second] }, 'demo.v1.UserService/ListUsers'),
  ]);
});

test('grpc-web-text decodes concatenated base64 chunks', () => {
  const [output] = frameHex(fixtures['unary-binary'].responseBody);
  assert.deepEqual(decodeGrpcWeb(textFixtures['unary-text']), [call({ input: '08 07', output })]);
});

test('status from response headers and non-grpc requests', () => {
  const headersOnly = { method: 'POST', url: 'https://x.dev/a.B/C', responseBody: '', responseHeaders: { 'content-type': 'application/grpc-web+proto', 'grpc-status': '16', 'grpc-message': 'expired' } };
  assert.deepEqual(decodeGrpcWeb(headersOnly)?.[0]?.error, { code: 'UNAUTHENTICATED', message: 'expired' });
  assert.equal(decodeGrpcWeb({ method: 'GET', url: 'https://x.dev/a', responseBody: '{}' }), null);
});
