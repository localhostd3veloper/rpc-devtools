import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKLOG_LIMIT, createRelay, type CaptureEvent } from './capture.ts';
import type { HarEntry } from './har.ts';

const request = (url: string): CaptureEvent => ({
  kind: 'request',
  entry: { request: { method: 'POST', url }, response: { status: 200 }, time: 1 } as HarEntry,
});
const urls = (events: CaptureEvent[]) => events.map((e) => (e.kind === 'request' ? e.entry.request.url : 'nav'));
const later = <T>(value: T, ms: number) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

test('events captured before the panel connects reach it on attach', async () => {
  const relay = createRelay(() => false);
  await relay.add(request('/a'));
  await relay.add(request('/b'));
  const seen: CaptureEvent[] = [];
  relay.attach((events) => seen.push(...events));
  await relay.add(request('/c'));
  assert.deepEqual(urls(seen), ['/a', '/b', '/c']);
});

test('a slow body keeps its place ahead of a later navigation', async () => {
  const relay = createRelay(() => false);
  const seen: CaptureEvent[] = [];
  relay.attach((events) => seen.push(...events));
  relay.add(later(request('/slow'), 20));
  relay.add({ kind: 'navigated' });
  await relay.add(request('/next'));
  assert.deepEqual(urls(seen), ['/slow', 'nav', '/next']);
});

test('a navigation while detached drops the backlog unless the log is preserved', async () => {
  for (const preserve of [false, true]) {
    const relay = createRelay(() => preserve);
    await relay.add(request('/old'));
    await relay.add({ kind: 'navigated' });
    await relay.add(request('/new'));
    const seen: CaptureEvent[] = [];
    relay.attach((events) => seen.push(...events));
    assert.deepEqual(urls(seen), preserve ? ['/old', 'nav', '/new'] : ['nav', '/new']);
  }
});

test('a send that throws, or a detach, buffers until the next attach', async () => {
  const relay = createRelay(() => false);
  const broken = () => {
    throw new Error('disconnected');
  };
  relay.attach(broken);
  await relay.add(request('/a'));
  relay.detach(broken);
  await relay.add(request('/b'));
  const seen: CaptureEvent[] = [];
  relay.attach((events) => seen.push(...events));
  assert.deepEqual(urls(seen), ['/a', '/b']);
});

test('a stale detach does not unhook the current panel', async () => {
  const relay = createRelay(() => false);
  const old = () => undefined;
  const seen: CaptureEvent[] = [];
  const current = (events: CaptureEvent[]) => void seen.push(...events);
  relay.attach(old);
  relay.attach(current);
  relay.detach(old);
  await relay.add(request('/a'));
  assert.deepEqual(urls(seen), ['/a']);
});

test('the backlog keeps only the newest events', async () => {
  const relay = createRelay(() => true);
  for (let i = 0; i < BACKLOG_LIMIT + 5; i++) relay.add(request(`/${i}`));
  await relay.add(request('/last'));
  const seen: CaptureEvent[] = [];
  relay.attach((events) => seen.push(...events));
  assert.equal(seen.length, BACKLOG_LIMIT);
  assert.equal(urls(seen).at(-1), '/last');
});
