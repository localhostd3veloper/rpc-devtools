import { test } from 'node:test';
import assert from 'node:assert/strict';
import v10 from '../fixtures/trpc-v10.json' with { type: 'json' };
import type { RawRequest } from './call.ts';
import { decodeTrpc } from './trpc.ts';

const demoLines = [
  '{"json":{"0":[[0],[null,0,0]],"1":[[0],[null,0,1]]}}',
  '{"json":[1,0,[[{"result":0}],["result",0,2]]]}',
  '{"json":[2,0,[[{"data":0}],["data",0,3]]]}',
  '{"json":[3,0,[[{"id":2,"name":"Grace Hopper","role":"admin","joinedAt":"2025-06-18T14:30:00.000Z"}]]],"meta":{"values":{"2.0.0.joinedAt":["Date"]},"v":1}}',
  '{"json":[0,0,[[{"result":0}],["result",0,4]]]}',
  '{"json":[4,0,[[{"data":0}],["data",0,5]]]}',
  '{"json":[5,0,[[{"p95Ms":182}]]],"meta":{"v":1}}',
];
const input = encodeURIComponent(JSON.stringify({ 0: { json: null, meta: { values: ['undefined'] } }, 1: { json: { id: 2 } } }));
const live = (responseBody: string, streaming: 'open' | 'closed' = 'open'): RawRequest => ({
  method: 'GET',
  url: `http://localhost:5180/api/trpc/team.report,user.byId?batch=1&input=${input}`,
  requestHeaders: { 'trpc-accept': 'application/jsonl' },
  responseBody,
  streaming,
});
const upTo = (n: number) => demoLines.slice(0, n).join('\n') + '\n';
const states = (req: RawRequest) => decodeTrpc(req)?.map((c) => (c.pending ? 'pending' : c.error ? 'error' : 'done'));

test('a live jsonl batch shows every procedure as pending before any line arrives', () => {
  assert.deepEqual(states(live('')), ['pending', 'pending']);
  assert.deepEqual(states(live('{"json":{"0":[[0],[null')), ['pending', 'pending']);
});

test('a live jsonl batch fills in each result as its chunks arrive', () => {
  assert.deepEqual(states(live(upTo(1))), ['pending', 'pending']);
  assert.deepEqual(states(live(upTo(3))), ['pending', 'pending']);
  const half = decodeTrpc(live(upTo(4)));
  assert.deepEqual(half?.map((c) => c.pending ?? false), [true, false]);
  assert.deepEqual(half?.[1]?.output, { id: 2, name: 'Grace Hopper', role: 'admin', joinedAt: '2025-06-18T14:30:00.000Z' });
  assert.deepEqual(states(live(upTo(7))), ['done', 'done']);
  assert.deepEqual(decodeTrpc(live(upTo(7)))?.[0]?.output, { p95Ms: 182 });
});

test('a half-received line is ignored until its newline arrives', () => {
  assert.deepEqual(states(live(upTo(3) + demoLines[3]!.slice(0, 40))), ['pending', 'pending']);
});

test('a stream cut short keeps the results that arrived and marks the rest pending', () => {
  assert.deepEqual(states(live(upTo(4), 'closed')), ['pending', 'done']);
});

test('a live v10 streamed batch decodes each index as it arrives', () => {
  const req = v10['stream-batch'] as RawRequest;
  const lines = req.responseBody.split('\n');
  const partial = (n: number) => ({ ...req, responseBody: lines.slice(0, n).join('\n') + '\n', streaming: 'open' as const });
  assert.deepEqual(states(partial(1)), ['pending', 'error', 'pending']);
  assert.deepEqual(states(partial(2)), ['done', 'error', 'pending']);
  assert.deepEqual(states({ ...req, streaming: 'closed' }), ['done', 'error', 'done']);
});

test('a captured body without the live flag still needs every result', () => {
  assert.equal(decodeTrpc({ ...live(upTo(4)), streaming: undefined }), null);
});
