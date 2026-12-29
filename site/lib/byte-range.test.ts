import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseByteRange } from './byte-range.ts';

test('reads the ranges a video player asks for', () => {
  assert.deepEqual(parseByteRange('bytes=0-1', 100), { start: 0, end: 1 });
  assert.deepEqual(parseByteRange('bytes=40-', 100), { start: 40, end: 99 });
  assert.deepEqual(parseByteRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.deepEqual(parseByteRange('bytes=0-500', 100), { start: 0, end: 99 });
});

test('rejects ranges it cannot serve', () => {
  for (const header of ['bytes=100-', 'bytes=9-3', 'bytes=-', 'bytes=-0', 'bytes=0-1,4-5', 'items=0-1']) assert.equal(parseByteRange(header, 100), null);
});
