import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HarEntry } from './har.ts';
import { applyLive, claimHar, isStreamRequest, livePattern, liveSource, type LiveEvent, type LiveRecord } from './live.ts';

const url = 'http://localhost:5180/api/trpc/team.report,user.byId?batch=1';
const start: LiveEvent = {
  type: 'start',
  id: 'a',
  method: 'GET',
  url,
  requestHeaders: { 'trpc-accept': 'application/jsonl' },
  status: 200,
  responseHeaders: { 'content-type': 'application/json' },
  startedAt: '2026-12-18T10:00:00.000Z',
};
const har = (content = ''): HarEntry => ({ request: { method: 'GET', url }, response: { status: 200, content: { size: content.length } }, time: 410 });

test('only tRPC stream requests are hooked', () => {
  assert.equal(isStreamRequest({ 'trpc-accept': 'application/jsonl' }), true);
  assert.equal(isStreamRequest({ 'trpc-batch-mode': 'stream' }), true);
  assert.equal(isStreamRequest({ accept: 'application/jsonl' }), true);
  assert.equal(isStreamRequest({ 'content-type': 'application/json' }), false);
});

test('the live pattern covers one host on any port, http or https only', () => {
  assert.equal(livePattern('http://localhost:5180/app?x=1'), 'http://localhost/*');
  assert.equal(livePattern('https://app.example.com/'), 'https://app.example.com/*');
  assert.equal(livePattern('chrome://extensions/'), null);
  assert.equal(livePattern('not a url'), null);
  assert.equal(livePattern(undefined), null);
});

test('chunks build up the body and the end closes the stream', () => {
  const records = new Map<string, LiveRecord>();
  applyLive(records, start);
  applyLive(records, { type: 'chunk', id: 'a', text: 'line 1\n', at: 5 });
  const record = applyLive(records, { type: 'chunk', id: 'a', text: 'line 2\n', at: 9 })!;
  assert.deepEqual(liveSource(record), { entry: record.entry, content: 'line 1\nline 2\n', streaming: 'open' });
  assert.equal(record.entry.time, 9);
  applyLive(records, { type: 'end', id: 'a', at: 12 });
  assert.equal(liveSource(record).streaming, 'closed');
  assert.equal(applyLive(records, { type: 'chunk', id: 'a', text: 'late', at: 20 }), undefined);
  assert.equal(applyLive(records, { type: 'chunk', id: 'unknown', text: 'x', at: 1 }), undefined);
});

test('the Network entry for a live stream is claimed once, by method and url', () => {
  const records = new Map<string, LiveRecord>();
  applyLive(records, start);
  applyLive(records, { ...start, id: 'b' });
  const first = claimHar(records, har());
  const second = claimHar(records, har());
  assert.equal(first, records.get('a'));
  assert.equal(second, records.get('b'));
  assert.equal(claimHar(records, har()), undefined);
  assert.equal(claimHar(records, { ...har(), request: { method: 'POST', url } }), undefined);
});

test('a body Chrome dropped is filled from the live capture, a kept one wins', () => {
  const records = new Map<string, LiveRecord>();
  const record = applyLive(records, start)!;
  applyLive(records, { type: 'chunk', id: 'a', text: 'live body\n', at: 5 });
  claimHar(records, har());
  assert.deepEqual(liveSource(record), { entry: record.har!.entry, content: 'live body\n', streaming: 'open' });

  const kept = applyLive(records, { ...start, id: 'c' })!;
  claimHar(records, har('full'), 'full body');
  assert.deepEqual(liveSource(kept), { entry: kept.har!.entry, content: 'full body', encoding: undefined });
});

const sseStart: LiveEvent = {
  type: 'start',
  id: 's',
  method: 'GET',
  url: 'http://localhost:5180/api/trpc/clock.ticks?input=%7B%7D',
  requestHeaders: { accept: 'text/event-stream' },
  status: 200,
  responseHeaders: { 'content-type': 'text/event-stream' },
  startedAt: '2026-12-22T10:00:00.000Z',
};

test('an event stream keeps the time each chunk arrived, even once Chrome reports it', () => {
  const records = new Map<string, LiveRecord>();
  const record = applyLive(records, sseStart)!;
  applyLive(records, { type: 'chunk', id: 's', text: 'event: connected\ndata: {}\n\n', at: 4 });
  applyLive(records, { type: 'chunk', id: 's', text: 'data: 1\n\n', at: 30 });
  applyLive(records, { type: 'end', id: 's', at: 31 });
  claimHar(records, { request: { method: 'GET', url: sseStart.url }, response: { status: 200 }, time: 31 }, 'data: 1\n\n');
  const source = liveSource(record);
  assert.equal(source.content, 'event: connected\ndata: {}\n\ndata: 1\n\n');
  assert.deepEqual(source.timeline, [
    { offset: 27, at: 4 },
    { offset: 36, at: 30 },
  ]);
  assert.equal(source.streaming, 'closed');
});

test('socket frames build up as HAR WebSocket messages', () => {
  const records = new Map<string, LiveRecord>();
  const record = applyLive(records, { type: 'socket', id: 'w', url: 'ws://localhost:5180/api/ws', startedAt: '2026-12-22T10:00:00.000Z' })!;
  applyLive(records, { type: 'frame', id: 'w', direction: 'send', text: '{"id":1}', at: 5 });
  applyLive(records, { type: 'frame', id: 'w', direction: 'receive', text: '{"id":1,"result":{"type":"started"}}', at: 9 });
  const source = liveSource(record);
  assert.equal(source.streaming, 'open');
  assert.equal(source.entry.response.status, 101);
  assert.deepEqual(source.entry._webSocketMessages, [
    { type: 'send', time: 1797933600.005, opcode: 1, data: '{"id":1}' },
    { type: 'receive', time: 1797933600.009, opcode: 1, data: '{"id":1,"result":{"type":"started"}}' },
  ]);
  applyLive(records, { type: 'end', id: 'w', at: 12 });
  claimHar(records, { request: { method: 'GET', url: 'ws://localhost:5180/api/ws' }, response: { status: 101 }, time: 12 });
  assert.equal(liveSource(record).entry._webSocketMessages?.length, 2);
  assert.equal(liveSource(record).streaming, 'closed');
});
