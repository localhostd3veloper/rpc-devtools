import { readFileSync } from 'node:fs';
import { buildRegistry } from './schema.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGrpcWeb } from './grpc-web.ts';
import type { Call } from './call.ts';
import { adaJson, adaTree } from '../fixtures/users.ts';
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

test('binary unary call infers message fields without a schema', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-binary']), [call({ inferred: true, input: { '#1 varint': 7 }, output: adaTree(7) })]);
});

test('trailers-only error reads status and percent-encoded message; an empty message is all defaults', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-error']), [
    call({ inferred: true, input: {}, error: { code: 'NOT_FOUND', message: 'no user with id 0' } }),
  ]);
});

test('json mode survives the text decoding that mangles flag and length bytes', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-json']), [call({ input: { id: 7 }, output: adaJson(7) })]);
});

test('server stream shows every message', () => {
  assert.deepEqual(decodeGrpcWeb(fixtures['stream-binary']), [
    call({ inferred: true, input: { '#1 varint': 2 }, output: [adaTree(1), adaTree(2)] }, 'demo.v1.UserService/ListUsers'),
  ]);
});

test('grpc-web-text decodes concatenated base64 chunks', () => {
  assert.deepEqual(decodeGrpcWeb(textFixtures['unary-text']), [call({ inferred: true, input: { '#1 varint': 7 }, output: adaTree(7) })]);
});

test('status from response headers and non-grpc requests', () => {
  const headersOnly = { method: 'POST', url: 'https://x.dev/a.B/C', responseBody: '', responseHeaders: { 'content-type': 'application/grpc-web+proto', 'grpc-status': '16', 'grpc-message': 'expired' } };
  assert.deepEqual(decodeGrpcWeb(headersOnly)?.[0]?.error, { code: 'UNAUTHENTICATED', message: 'expired' });
  assert.equal(decodeGrpcWeb({ method: 'GET', url: 'https://x.dev/a', responseBody: '{}' }), null);
});

test('with a schema, fields get names and status details decode', () => {
  const { registry } = buildRegistry([{ name: 'demo.proto', text: readFileSync(new URL('../demo/demo.proto', import.meta.url), 'utf8') }]);
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-binary'], registry), [call({ input: { id: 7 }, output: adaJson(7) })]);
  assert.deepEqual(decodeGrpcWeb(fixtures['unary-error'], registry)?.[0]?.error, {
    code: 'NOT_FOUND',
    message: 'no user with id 0',
    details: [{ type: 'demo.v1.GetUserRequest', value: {} }],
  });
});
