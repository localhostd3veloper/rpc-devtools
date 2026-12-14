import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WIDTHS, MIN_WIDTH, readWidths, resizeColumns } from './columns.ts';

test('the Name border resizes only Status', () => {
  assert.deepEqual(resizeColumns(DEFAULT_WIDTHS, 0, -30), { ...DEFAULT_WIDTHS, status: 202 });
  assert.equal(resizeColumns(DEFAULT_WIDTHS, 0, 1000).status, MIN_WIDTH);
});

test('an inner border moves width between its two neighbours', () => {
  assert.deepEqual(resizeColumns(DEFAULT_WIDTHS, 2, 10), { ...DEFAULT_WIDTHS, type: 102, batch: 54 });
  const squeezed = resizeColumns(DEFAULT_WIDTHS, 3, 500);
  assert.equal(squeezed.time, MIN_WIDTH);
  assert.equal(squeezed.batch + squeezed.time, DEFAULT_WIDTHS.batch + DEFAULT_WIDTHS.time);
});

test('saved widths fall back to defaults when missing or broken', () => {
  assert.deepEqual(readWidths(null), DEFAULT_WIDTHS);
  assert.deepEqual(readWidths('{oops'), DEFAULT_WIDTHS);
  assert.deepEqual(readWidths('{"status":5,"type":"x"}'), { ...DEFAULT_WIDTHS, status: MIN_WIDTH });
});
