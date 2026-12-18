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
