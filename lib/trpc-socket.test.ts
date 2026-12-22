import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixtures from '../fixtures/trpc-subscriptions.json' with { type: 'json' };
import type { Frame, RawRequest } from './call.ts';
import { decodeTrpcSocket } from './trpc-socket.ts';
import { isTrpcSocketFrame } from './trpc-socket-frame.ts';

const socket = fixtures.websocket as RawRequest;
const frames = socket.frames as Frame[];
const at = (n: number) => `2026-12-22T10:00:0${n}.000Z`;

test('every request on a tRPC socket becomes its own call', () => {
  const calls = decodeTrpcSocket(socket)!;
  assert.deepEqual(
    calls.map((c) => [c.procedure, c.stream ?? (c.pending ? 'pending' : 'answered')]),
    [
      ['greet', 'answered'],
      ['add', 'answered'],
      ['ticks', 'ended'],
      ['failing', 'ended'],
      ['forever', 'stopped'],
    ],
  );
});

test('queries and mutations read their input and output through superjson', () => {
  const [greet, add] = decodeTrpcSocket(socket)!;
  assert.deepEqual([greet?.input, greet?.output, greet?.transport], [{ name: 'Ada' }, 'hi Ada', 'websocket']);
  assert.deepEqual([add?.input, add?.output], [{ a: 2, b: 3 }, 5]);
});

test('subscription events are timed from the subscribe message', () => {
  const ticks = decodeTrpcSocket(socket)![2]!;
  const sentAt = frames.find((f) => f.text.includes('"path":"ticks"'))!.at;
  const received = frames.filter((f) => f.direction === 'receive' && f.text.includes('"id":3,"result":{"type":"data"')).map((f) => f.at - sentAt);
  assert.deepEqual(ticks.input, { count: 3 });
  assert.deepEqual(ticks.events, [1, 2, 3].map((n, i) => ({ at: received[i], data: { n, at: at(n) } })));
  assert.deepEqual(ticks.output, { n: 3, at: at(3) });
});

test('an error frame fails the subscription, and an unsubscribe reads as stopped', () => {
  const [, , , failing, forever] = decodeTrpcSocket(socket)!;
  assert.deepEqual(failing?.error, { code: 'FORBIDDEN', message: 'Not allowed to watch this channel' });
  assert.equal(failing?.input, undefined);
  assert.deepEqual(forever?.events?.map((e) => e.data), [1, 2]);
});

test('while the socket is open, unanswered calls wait and subscriptions stay open', () => {
  const cut = frames.findIndex((f) => f.text.includes('"id":3,"result":{"type":"data"'));
  const open = decodeTrpcSocket({ ...socket, frames: frames.slice(0, cut + 1), streaming: 'open' })!;
  assert.equal(open[2]?.stream, 'open');
  assert.equal(open[2]?.events?.length, 1);
  const unanswered = decodeTrpcSocket({ ...socket, frames: frames.slice(0, 1), streaming: 'open' })!;
  assert.equal(unanswered[0]?.pending, true);
  assert.equal(decodeTrpcSocket({ ...socket, frames: frames.slice(0, cut + 1) })![2]?.stream, 'closed');
});

test('only frames shaped like tRPC mark a socket as tRPC', () => {
  assert.equal(isTrpcSocketFrame('send', frames[0]!.text), true);
  assert.equal(isTrpcSocketFrame('receive', frames[1]!.text), true);
  assert.equal(isTrpcSocketFrame('send', '{"method":"connectionParams","data":{"token":"x"}}'), true);
  assert.equal(isTrpcSocketFrame('send', '[{"id":1,"method":"query","params":{"path":"a"}}]'), true);
  assert.equal(isTrpcSocketFrame('send', 'PING'), false);
  assert.equal(isTrpcSocketFrame('send', '{"type":"subscribe","id":"1","payload":{"query":"{ a }"}}'), false);
  assert.equal(isTrpcSocketFrame('receive', '{"id":1,"result":{"type":"next"}}'), false);
  assert.equal(isTrpcSocketFrame('send', 'not json'), false);
  assert.equal(isTrpcSocketFrame('receive', '{"id":4,"error":{"json":{"message":"no","code":-32003}}}'), true);
  assert.equal(decodeTrpcSocket({ ...socket, frames: [{ direction: 'send', text: '{"hello":"world"}', at: 0 }] }), null);
  assert.equal(decodeTrpcSocket({ ...socket, frames: undefined }), null);
});
