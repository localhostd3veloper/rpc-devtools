import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGrpcWeb } from './grpc-web.ts';
import type { Call } from './call.ts';
import fixtures from '../fixtures/grpc-web.json' with { type: 'json' };
import textFixtures from '../fixtures/grpc-web-text.json' with { type: 'json' };

const call = (fields: Partial<Call>): Call => ({
  protocol: 'grpc-web',
  procedure: 'demo.v1.UserService/GetUser',
  input: undefined,
  output: undefined,
  error: undefined,
  ...fields,
});

test('binary unary call shows service, method and message bytes', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-binary']), [call({ input: '08 07', output: '08 07 12 03 41 64 61' })]);
});

test('trailers-only error reads status and percent-encoded message; an empty message is all defaults', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-error']), [
    call({ input: {}, error: { code: 'NOT_FOUND', message: 'no user with id 0' } }),
  ]);
});

test('json mode parses messages even when the trailer flag was mangled by text decoding', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-json']), [call({ input: { id: 7 }, output: { id: 7, name: 'Ada' } })]);
});

test('grpc-web-text decodes concatenated base64 chunks', () => {
  assert.deepEqual(decodeGrpcWeb(textFixtures['unary-text']), [call({ input: '08 07', output: '08 07 12 03 41 64 61' })]);
});

test('status from response headers and non-grpc requests', () => {
  const headersOnly = { method: 'POST', url: 'https://x.dev/a.B/C', responseBody: '', responseHeaders: { 'content-type': 'application/grpc-web+proto', 'grpc-status': '16', 'grpc-message': 'expired' } };
  assert.deepEqual(decodeGrpcWeb(headersOnly)?.[0]?.error, { code: 'UNAUTHENTICATED', message: 'expired' });
  assert.equal(decodeGrpcWeb({ method: 'GET', url: 'https://x.dev/a', responseBody: '{}' }), null);
});
