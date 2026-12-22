import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixtures from '../fixtures/trpc-subscriptions.json' with { type: 'json' };
import type { RawRequest } from './call.ts';
import { decodeTrpcSse } from './trpc-sse.ts';
import { decodeTrpc } from './trpc.ts';

const at = (n: number) => `2026-12-22T10:00:0${n}.000Z`;

test('a superjson subscription over SSE becomes one call with every event, unwrapped', () => {
  const [call] = decodeTrpcSse(fixtures['sse-superjson'])!;
  assert.deepEqual(call, {
    protocol: 'trpc',
    procedure: 'ticks',
    input: { count: 3 },
    output: { n: 3, at: at(3) },
    transport: 'sse',
    events: [1, 2, 3].map((n) => ({ at: undefined, data: { n, at: at(n) } })),
    stream: 'ended',
  });
});

test('a subscription without a transformer reads its events as plain JSON', () => {
  const [call] = decodeTrpcSse(fixtures['sse-plain'])!;
  assert.deepEqual(call?.input, { count: 2 });
  assert.deepEqual(call?.events?.map((e) => e.data), [1, 2].map((n) => ({ n, at: at(n) })));
});

test('tracked events keep their ids', () => {
  const [call] = decodeTrpcSse(fixtures['sse-tracked'])!;
  assert.deepEqual(call?.events, [
    { at: undefined, id: 'msg-1', data: { text: 'message msg-1' } },
    { at: undefined, id: 'msg-2', data: { text: 'message msg-2' } },
  ]);
});

test('a serialized error ends the subscription with the tRPC error code', () => {
  const [call] = decodeTrpcSse(fixtures['sse-error'])!;
  assert.deepEqual(call?.events?.map((e) => e.data), [{ step: 1 }]);
  assert.deepEqual(call?.error, { code: 'FORBIDDEN', message: 'Not allowed to watch this channel' });
  assert.equal(call?.stream, 'ended');
});

test('a live stream times each event by the chunk it arrived in, and stays open', () => {
  const req = fixtures['sse-superjson'];
  const first = req.responseBody.indexOf('data: {"json":{"n":2');
  const live: RawRequest = {
    ...req,
    responseBody: req.responseBody.slice(0, first),
    streaming: 'open',
    timeline: [
      { offset: 20, at: 3 },
      { offset: first, at: 25 },
    ],
  };
  const [call] = decodeTrpcSse(live)!;
  assert.equal(call?.stream, 'open');
  assert.deepEqual(call?.events?.map((e) => e.at), [25]);
});

test('a connection that closed without a return event reads as closed', () => {
  const req = fixtures['sse-plain'];
  const [call] = decodeTrpcSse({ ...req, responseBody: req.responseBody.slice(0, req.responseBody.indexOf('event: return')) })!;
  assert.equal(call?.stream, 'closed');
});

test('without Live, Chrome gives no events, and the subscription still shows with its input', () => {
  const [call] = decodeTrpcSse({ ...fixtures['sse-superjson'], responseBody: '' })!;
  assert.deepEqual(call?.events, []);
  assert.deepEqual(call?.input, { count: 3 });
});

test('event streams that are not tRPC are left alone', () => {
  const other = { method: 'GET', url: 'https://x.dev/notifications', responseHeaders: { 'content-type': 'text/event-stream' }, responseBody: 'data: hello\n\n' };
  assert.equal(decodeTrpcSse(other), null);
  assert.equal(decodeTrpcSse({ ...other, responseBody: '' }), null);
  assert.equal(decodeTrpcSse({ ...fixtures['sse-plain'], responseHeaders: {}, requestHeaders: {} }), null);
});

test('the batch decoder does not claim a subscription', () => {
  assert.equal(decodeTrpc(fixtures['sse-superjson']), null);
});
