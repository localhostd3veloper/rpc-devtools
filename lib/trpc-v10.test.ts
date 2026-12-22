import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixtures from '../fixtures/trpc-v10.json' with { type: 'json' };
import superjsonFixtures from '../fixtures/trpc-v10-superjson.json' with { type: 'json' };
import socketFixtures from '../fixtures/trpc-v10-subscriptions.json' with { type: 'json' };
import type { RawRequest } from './call.ts';
import { decodeTrpc } from './trpc.ts';
import { decodeTrpcSocket } from './trpc-socket.ts';
import { isTrpcSocketFrame } from './trpc-socket-frame.ts';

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

for (const [label, socket] of Object.entries(socketFixtures) as [string, RawRequest][]) {
  test(`v10 ${label}: every request on the socket decodes like v11`, () => {
    const calls = decodeTrpcSocket(socket)!;
    assert.deepEqual(
      calls.map((c) => [c.procedure, c.input, c.stream ?? c.output]),
      [
        ['greet', { name: 'Ada' }, 'hi Ada'],
        ['add', { a: 2, b: 3 }, 5],
        ['ticks', { count: 3 }, 'ended'],
        ['failing', undefined, 'ended'],
        ['forever', undefined, 'stopped'],
      ],
    );
  });

  test(`v10 ${label}: events, errors and batched stop frames`, () => {
    const [, , ticks, failing, forever] = decodeTrpcSocket(socket)!;
    assert.deepEqual(ticks?.events?.map((e) => e.data), [1, 2, 3].map((n) => ({ n, at: `2026-12-22T10:00:0${n}.000Z` })));
    assert.deepEqual(failing?.events?.map((e) => e.data), [{ step: 1 }]);
    assert.deepEqual(failing?.error, { code: 'FORBIDDEN', message: 'Not allowed to watch this channel' });
    assert.deepEqual(forever?.events?.map((e) => e.data), [1, 2]);
  });

  test(`v10 ${label}: the first frame marks the socket as tRPC for live capture`, () => {
    const [first] = socket.frames!;
    assert.equal(isTrpcSocketFrame(first!.direction, first!.text), true);
  });
}
