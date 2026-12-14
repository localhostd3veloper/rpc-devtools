import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeConnect } from './connect.ts';
import type { Call } from './call.ts';
import { adaJson, frameHex } from '../fixtures/users.ts';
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

test('unary binary shows message bytes', () => {
  const output = Buffer.from(fixtures['unary-binary'].responseBody, 'base64').toString('hex').replace(/(..)(?!$)/g, '$1 ');
  assert.deepEqual(decodeConnect(fixtures['unary-binary']), [call({ input: '08 07', output })]);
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
  const [first, second] = frameHex(fixtures['stream-binary'].responseBody);
  assert.deepEqual(decodeConnect(fixtures['stream-binary']), [call({ input: '08 02', output: [first, second] }, list)]);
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
