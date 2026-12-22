import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axisOf, barOf, gridPct, niceStep, rulerLabel, rulerOf, segmentsOf, type Span } from './waterfall.ts';

const span = (startMs: number, durationMs: number, extra: Partial<Span> = {}): Span => ({ startMs, durationMs, isOpen: false, eventOffsetsMs: [], ...extra });

test('grid steps land on round numbers', () => {
  assert.equal(niceStep(1000), 250);
  assert.equal(niceStep(130), 50);
  assert.equal(niceStep(9), 2.5);
  assert.equal(niceStep(0), 0.25);
});

test('the axis runs from the earliest start to the latest end', () => {
  assert.equal(axisOf([]), undefined);
  assert.deepEqual(axisOf([span(1000, 50), span(1020, 100)]), { startMs: 1000, totalMs: 120, gridStepMs: 50 });
});

test('a late event stretches the axis past the duration', () => {
  assert.equal(axisOf([span(0, 10, { eventOffsetsMs: [400] })])?.totalMs, 400);
});

test('bars sit on the axis by start and duration', () => {
  const axis = axisOf([span(1000, 100), span(1050, 150)])!;
  assert.deepEqual(barOf(span(1050, 150), axis), { offsetMs: 50, leftPct: 25, widthPct: 75, isOpen: false, segments: [], ticksPct: [] });
});

test('an open stream reaches the right edge and marks each event', () => {
  const axis = axisOf([span(0, 100), span(20, 0, { isOpen: true, eventOffsetsMs: [30, 80] })])!;
  const bar = barOf(span(20, 0, { isOpen: true, eventOffsetsMs: [30, 80] }), axis);
  assert.equal(bar.leftPct, 20);
  assert.equal(bar.widthPct, 80);
  assert.deepEqual(bar.ticksPct, [50, 100]);
});

test('phases fold into queued, waiting and download shares', () => {
  assert.deepEqual(segmentsOf(undefined), []);
  assert.deepEqual(segmentsOf({ blocked: -1, dns: -1, connect: -1, send: 0, wait: 0, receive: 0 }), []);
  assert.deepEqual(segmentsOf({ blocked: 5, dns: -1, connect: 5, ssl: 3, send: 10, wait: 60, receive: 20 }), [
    { kind: 'lead', share: 0.2 },
    { kind: 'wait', share: 0.6 },
    { kind: 'receive', share: 0.2 },
  ]);
});

test('grid lines are spaced as a share of the axis', () => {
  assert.equal(gridPct({ startMs: 0, totalMs: 1000, gridStepMs: 250 }), 25);
});

test('the ruler labels each grid line', () => {
  assert.deepEqual(rulerOf({ startMs: 0, totalMs: 651, gridStepMs: 200 }).map((m) => m.label), ['200 ms', '400 ms', '600 ms']);
  assert.deepEqual(rulerOf({ startMs: 0, totalMs: 1000, gridStepMs: 250 }).map((m) => m.pct), [25, 50, 75, 100]);
  assert.equal(rulerLabel(2500), '2.5 s');
  assert.equal(rulerLabel(0.3 * 3), '0.9 ms');
});
