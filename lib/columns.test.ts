import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WIDTHS, fitColumns, MIN_WIDTH, NAME_SHARE, readWidths, resizeColumns, visibleColumns, WITHOUT_WATERFALL } from './columns.ts';

test('the Name border resizes only Status', () => {
  assert.deepEqual(resizeColumns(DEFAULT_WIDTHS, 0, -30), { ...DEFAULT_WIDTHS, status: 202 });
  assert.equal(resizeColumns(DEFAULT_WIDTHS, 0, 1000).status, MIN_WIDTH);
});

test('an inner border moves width between its two neighbours', () => {
  assert.deepEqual(resizeColumns(DEFAULT_WIDTHS, 2, 10), { ...DEFAULT_WIDTHS, type: 102, batch: DEFAULT_WIDTHS.batch - 10 });
  const squeezed = resizeColumns(DEFAULT_WIDTHS, 3, 500);
  assert.equal(squeezed.time, MIN_WIDTH);
  assert.equal(squeezed.batch + squeezed.time, DEFAULT_WIDTHS.batch + DEFAULT_WIDTHS.time);
});

test('saved widths fall back to defaults when missing or broken', () => {
  assert.deepEqual(readWidths(null), DEFAULT_WIDTHS);
  assert.deepEqual(readWidths('{oops'), DEFAULT_WIDTHS);
  assert.deepEqual(readWidths('{"status":5,"type":"x"}'), { ...DEFAULT_WIDTHS, status: MIN_WIDTH });
});

test('fitting leaves wide tables alone', () => {
  assert.deepEqual(fitColumns(DEFAULT_WIDTHS, 1200), DEFAULT_WIDTHS);
  assert.deepEqual(fitColumns(DEFAULT_WIDTHS, 0), DEFAULT_WIDTHS);
});

test('fitting keeps the Name share on narrow tables', () => {
  for (const total of [700, 500, 300, 120]) {
    const fitted = fitColumns({ ...DEFAULT_WIDTHS, status: 400 }, total);
    const sum = Object.values(fitted).reduce((s, w) => s + w, 0);
    assert.ok(total - sum >= total * NAME_SHARE, `Name too narrow at ${total}`);
  }
  const fitted = fitColumns(DEFAULT_WIDTHS, 600);
  assert.ok(fitted.status < DEFAULT_WIDTHS.status && fitted.time >= MIN_WIDTH);
});

test('Status gives way first and Time last', () => {
  const fitted = fitColumns(DEFAULT_WIDTHS, 520);
  assert.equal(fitted.time, DEFAULT_WIDTHS.time);
  assert.equal(fitted.type, DEFAULT_WIDTHS.type);
  assert.ok(fitted.status < DEFAULT_WIDTHS.status);
  const tight = fitColumns(DEFAULT_WIDTHS, 380);
  assert.equal(tight.status, MIN_WIDTH);
  assert.equal(tight.time, DEFAULT_WIDTHS.time);
});

test('a hidden Waterfall keeps its width and takes no budget', () => {
  const fitted = fitColumns(DEFAULT_WIDTHS, 700, WITHOUT_WATERFALL);
  assert.equal(fitted.waterfall, DEFAULT_WIDTHS.waterfall);
  const sum = WITHOUT_WATERFALL.reduce((s, c) => s + fitted[c], 0);
  assert.ok(sum <= 700 * (1 - NAME_SHARE));
  assert.deepEqual(fitColumns(DEFAULT_WIDTHS, 700, WITHOUT_WATERFALL), DEFAULT_WIDTHS);
});

test('Waterfall gives way after Status', () => {
  const fitted = fitColumns(DEFAULT_WIDTHS, 640);
  assert.equal(fitted.status, MIN_WIDTH);
  assert.ok(fitted.waterfall < DEFAULT_WIDTHS.waterfall && fitted.waterfall > MIN_WIDTH);
  assert.equal(fitted.batch, DEFAULT_WIDTHS.batch);
});

test('a narrow list keeps only Status and Time beside Name', () => {
  assert.deepEqual(visibleColumns(330, true), ['status', 'time']);
  assert.deepEqual(visibleColumns(600, true), WITHOUT_WATERFALL);
  assert.ok(visibleColumns(900, true).includes('waterfall'));
  assert.ok(!visibleColumns(900, false).includes('waterfall'));
});

test('resizing with hidden columns moves width between the visible neighbours', () => {
  const resized = resizeColumns(DEFAULT_WIDTHS, 1, -10, ['status', 'time']);
  assert.deepEqual(resized, { ...DEFAULT_WIDTHS, status: DEFAULT_WIDTHS.status - 10, time: DEFAULT_WIDTHS.time + 10 });
});
