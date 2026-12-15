import { test } from 'node:test';
import assert from 'node:assert/strict';
import fixtures from '../fixtures/trpc-v11.json' with { type: 'json' };
import { decodeTrpc } from './trpc.ts';

const call = (procedure: string, rest: object) => ({ protocol: 'trpc', procedure, input: undefined, output: undefined, error: undefined, ...rest });

test('batch of 3 queries becomes 3 calls matched by index', () => {
  assert.deepEqual(decodeTrpc(fixtures['batch-3-queries']), [
    call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }),
    call('user.byId', { input: 7, output: { id: 7, name: 'Ada' } }),
    call('ping', { output: 'pong' }),
  ]);
});

test('error envelope inside a batch', () => {
  assert.deepEqual(decodeTrpc(fixtures['batch-with-error']), [
    call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }),
    call('fail', { error: { code: 'NOT_FOUND', message: 'no such thing' } }),
  ]);
});

test('batched mutation reads input from the POST body', () => {
  assert.deepEqual(decodeTrpc(fixtures['batch-mutation']), [call('add', { input: { a: 2, b: 3 }, output: 5 })]);
});

test('httpLink without batching', () => {
  assert.deepEqual(decodeTrpc(fixtures['single-query']), [call('greet', { input: { name: 'Ada' }, output: 'hi Ada' })]);
  assert.deepEqual(decodeTrpc(fixtures['single-mutation']), [call('add', { input: { a: 2, b: 3 }, output: 5 })]);
  assert.deepEqual(decodeTrpc(fixtures['single-error']), [
    call('fail', { error: { code: 'NOT_FOUND', message: 'no such thing' } }),
  ]);
});

test('non-tRPC traffic is ignored', () => {
  const get = (url: string, responseBody: string) => decodeTrpc({ method: 'GET', url, responseBody });
  assert.equal(get('https://x.dev/api/users', '[{"id":1}]'), null);
  assert.equal(get('https://x.dev/', '<html></html>'), null);
  assert.equal(get('https://x.dev/rpc', '{"jsonrpc":"2.0","result":1,"id":1}'), null);
  assert.equal(get('https://x.dev/a,b?batch=1', '[{"result":{"data":1}}]'), null);
});

import superjsonFixtures from '../fixtures/trpc-v11-superjson.json' with { type: 'json' };

test('superjson: batch unwraps json and meta, missing input stays undefined', () => {
  assert.deepEqual(decodeTrpc(superjsonFixtures['batch-3-queries']), [
    call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }),
    call('user.byId', { input: 7, output: { id: 7, name: 'Ada' } }),
    call('ping', { output: 'pong' }),
  ]);
});

test('superjson: errors are unwrapped before reading code and message', () => {
  const expected = call('fail', { error: { code: 'NOT_FOUND', message: 'no such thing' } });
  assert.deepEqual(decodeTrpc(superjsonFixtures['batch-with-error'])?.[1], expected);
  assert.deepEqual(decodeTrpc(superjsonFixtures['single-error']), [expected]);
});

test('superjson: mutations and rich types', () => {
  assert.deepEqual(decodeTrpc(superjsonFixtures['single-mutation']), [call('add', { input: { a: 2, b: 3 }, output: 5 })]);
  assert.deepEqual(decodeTrpc(superjsonFixtures['rich-types']), [
    call('event', { output: { at: '2026-12-15T10:00:00.000Z', note: undefined, tags: ['a'] } }),
  ]);
});

test('a plain app returning a json key is not mistaken for superjson', () => {
  const res = decodeTrpc({ method: 'GET', url: 'https://x.dev/api/trpc/doc.get', responseBody: '{"result":{"data":{"json":"{}"}}}' });
  assert.deepEqual(res?.[0]?.output, { json: '{}' });
});

test('httpBatchStreamLink: jsonl batches resolve placeholders, errors included', () => {
  for (const set of [fixtures, superjsonFixtures]) {
    assert.deepEqual(decodeTrpc(set['stream-batch']), [
      call('greet', { input: { name: 'Ada' }, output: 'hi Ada' }),
      call('fail', { error: { code: 'NOT_FOUND', message: 'no such thing' } }),
      call('user.byId', { input: 7, output: { id: 7, name: 'Ada' } }),
    ]);
    assert.deepEqual(decodeTrpc(set['stream-mutation']), [call('add', { input: { a: 2, b: 3 }, output: 5 })]);
  }
});

test('httpBatchStreamLink with superjson keeps rich types', () => {
  assert.deepEqual(decodeTrpc(superjsonFixtures['stream-rich-types']), [
    call('event', { output: { at: '2026-12-15T10:00:00.000Z', note: undefined, tags: ['a'] } }),
    call('ping', { output: 'pong' }),
  ]);
});

test('a call whose response body Chrome dropped keeps its procedure and input', () => {
  const req = { ...superjsonFixtures['batch-3-queries'], responseBody: '', responseDropped: true };
  assert.deepEqual(decodeTrpc(req), [
    call('greet', { input: { name: 'Ada' } }),
    call('user.byId', { input: 7 }),
    call('ping', {}),
  ]);
  assert.equal(decodeTrpc({ ...req, responseDropped: false }), null);
  assert.equal(decodeTrpc({ ...req, url: 'https://x.dev/api/other?batch=1' }), null);
});

test('FormData and binary inputs from httpLink', () => {
  assert.deepEqual(decodeTrpc(superjsonFixtures['upload-form-data']), [
    call('upload.form', {
      input: { title: 'Quarterly report', file: { file: 'report.csv', type: 'text/csv', size: 17 } },
      output: { received: { title: 'Quarterly report', file: 'report.csv, 17 bytes' } },
    }),
  ]);
  assert.deepEqual(decodeTrpc(superjsonFixtures['upload-octet-stream']), [
    call('upload.bytes', {
      input: { type: 'application/octet-stream', size: 10, bytes: '89 50 4e 47 0d 0a 1a 0a 00 ff' },
      output: { size: 10 },
    }),
  ]);
});
