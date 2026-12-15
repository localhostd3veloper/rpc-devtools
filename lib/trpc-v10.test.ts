import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixtures from '../fixtures/trpc-v10.json' with { type: 'json' };
import superjsonFixtures from '../fixtures/trpc-v10-superjson.json' with { type: 'json' };
import { decodeTrpc } from './trpc.ts';

const call = (procedure: string, rest: object) => ({ protocol: 'trpc', procedure, input: undefined, output: undefined, error: undefined, ...rest });

const notFound = { error: { code: 'NOT_FOUND', message: 'no such thing' } };

for (const [label, set] of [
  ['plain', fixtures],
  ['superjson', superjsonFixtures],
] as const) {
  test(`v10 ${label}: batches, single calls and errors decode like v11`, () => {
    assert.deepEqual(decodeTrpc(set['batch-3-queries']), [
      call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }),
      call('user.byId', { input: 7, output: { id: 7, name: 'Ada' } }),
      call('ping', { output: 'pong' }),
    ]);
    assert.deepEqual(decodeTrpc(set['batch-with-error']), [call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }), call('fail', notFound)]);
    assert.deepEqual(decodeTrpc(set['batch-mutation']), [call('add', { input: { a: 2, b: 3 }, output: 5 })]);
    assert.deepEqual(decodeTrpc(set['single-query']), [call('greet', { input: { name: 'Ada' }, output: 'hi Ada' })]);
    assert.deepEqual(decodeTrpc(set['single-error']), [call('fail', notFound)]);
  });

  test(`v10 ${label}: a streamed batch arrives as an object keyed by index, in finish order`, () => {
    assert.deepEqual(decodeTrpc(set['stream-batch']), [
      call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }),
      call('fail', notFound),
      call('user.byId', { input: 7, output: { id: 7, name: 'Ada' } }),
    ]);
  });
}

test('v10 superjson: rich types', () => {
  assert.deepEqual(decodeTrpc(superjsonFixtures['rich-types']), [call('event', { output: { at: '2026-12-15T10:00:00.000Z', note: undefined, tags: ['a'] } })]);
});

test('an object keyed by index with a gap is not a batch', () => {
  const req = fixtures['stream-batch'];
  assert.equal(decodeTrpc({ ...req, responseBody: '{"0":{"result":{"data":1}},"2":{"result":{"data":2}}}' }), null);
});
