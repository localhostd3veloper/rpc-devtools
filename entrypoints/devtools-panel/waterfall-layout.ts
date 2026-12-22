import type { CSSProperties } from 'react';
import { axisOf, barOf, gridPct, rulerOf, type Axis, type Bar, type RulerMark, type Span } from '@/lib/waterfall';
import { ms, spanOf, type Row } from './rows';

export type WaterfallLayout = { axis: Axis; bars: Map<number, Bar>; ruler: RulerMark[]; gridStyle: CSSProperties; title: string };

export function layoutOf(rows: Row[]): WaterfallLayout | undefined {
  const spans = rows.flatMap((row): [number, Span][] => {
    const span = spanOf(row);
    return span ? [[row.id, span]] : [];
  });
  const axis = axisOf(spans.map(([, span]) => span));
  if (!axis) return undefined;
  return {
    axis,
    bars: new Map(spans.map(([id, span]) => [id, barOf(span, axis)])),
    ruler: rulerOf(axis),
    gridStyle: { '--wf-grid': `${gridPct(axis)}%` } as CSSProperties,
    title: `Every call on one time axis, ${ms(axis.totalMs)} from the first start to the last finish. Hover a call to see which others overlap it.`,
  };
}

export function showGuides(table: HTMLTableElement | null, bar: Bar | undefined) {
  if (!table) return;
  if (!bar) {
    delete table.dataset.guides;
    return;
  }
  table.style.setProperty('--wf-from', `${bar.leftPct}%`);
  table.style.setProperty('--wf-to', `${bar.leftPct + bar.widthPct}%`);
  table.dataset.guides = bar.isOpen ? 'open' : 'closed';
}
