import { readFileSync } from 'node:fs';
import { buildRegistry } from './schema.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeConnect } from './connect.ts';
import type { Call } from './call.ts';
import { adaJson, adaTree } from '../fixtures/users.ts';
import fixtures from '../fixtures/connect.json' with { type: 'json' };

const call = (fields: Partial<Call>, procedure = 'demo.v1.UserService/GetUser'): Call => ({
  protocol: 'connect',
  procedure,
  input: undefined,
  output: undefined,
  error: undefined,
  ...fields,
});

test('unary json, POST and GET', () => {
  const expected = [call({ input: { id: 7 }, output: adaJson(7) })];
  assert.deepEqual(decodeConnect(fixtures['unary-json']), expected);
  assert.deepEqual(decodeConnect(fixtures['unary-get']), expected);
});

test('unary binary infers message fields', () => {
  assert.deepEqual(decodeConnect(fixtures['unary-binary']), [call({ inferred: true, input: { '#1 varint': 7 }, output: adaTree(7) })]);
});

test('unary error reads code, message and details', () => {
  assert.deepEqual(decodeConnect(fixtures['unary-error']), [
    call({
      input: {},
      error: { code: 'NOT_FOUND', message: 'no user with id 0', details: [{ type: 'demo.v1.GetUserRequest', value: {}, debug: {} }] },
    }),
  ]);
});

test('server streams, json and binary', () => {
  const list = 'demo.v1.UserService/ListUsers';
  assert.deepEqual(decodeConnect(fixtures['stream-json']), [call({ input: { limit: 2 }, output: [adaJson(1), adaJson(2)] }, list)]);
  assert.deepEqual(decodeConnect(fixtures['stream-binary']), [
    call({ inferred: true, input: { '#1 varint': 2 }, output: [adaTree(1), adaTree(2)] }, list),
  ]);
});

test('a stream that ends in an error keeps its messages', () => {
  assert.deepEqual(decodeConnect(fixtures['stream-error']), [
    call(
      {
        input: { limit: 3 },
        output: [adaJson(1), adaJson(2), adaJson(3)],
        error: { code: 'RESOURCE_EXHAUSTED', message: 'page limit is 2' },
      },
      'demo.v1.UserService/ListUsers',
    ),
  ]);
});

test('plain json posts are not Connect', () => {
  const trpcLike = { method: 'POST', url: 'https://x.dev/api/trpc/a.b', requestHeaders: { 'content-type': 'application/json' }, responseBody: '{}' };
  assert.equal(decodeConnect(trpcLike), null);
});

test('with a schema, binary calls decode to the same JSON as JSON mode', () => {
  const { registry } = buildRegistry([{ name: 'demo.proto', text: readFileSync(new URL('../demo/demo.proto', import.meta.url), 'utf8') }]);
  assert.deepEqual(decodeConnect(fixtures['unary-binary'], registry), [call({ input: { id: 7 }, output: adaJson(7) })]);
  assert.deepEqual(decodeConnect(fixtures['stream-binary'], registry), [
    call({ input: { limit: 2 }, output: [adaJson(1), adaJson(2)] }, 'demo.v1.UserService/ListUsers'),
  ]);
});
