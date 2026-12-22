export type Phases = Partial<Record<'blocked' | 'dns' | 'connect' | 'ssl' | 'send' | 'wait' | 'receive', number>>;

export type Span = { startMs: number; durationMs: number; isOpen: boolean; eventOffsetsMs: number[]; phases?: Phases };

export type Axis = { startMs: number; totalMs: number; gridStepMs: number };

export type Segment = { kind: 'lead' | 'wait' | 'receive'; share: number };

export type Bar = { offsetMs: number; leftPct: number; widthPct: number; isOpen: boolean; segments: Segment[]; ticksPct: number[] };

const GRID_INTERVALS = 4;
const NICE_MULTIPLIERS = [1, 2, 2.5, 5, 10];

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const positive = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : 0);

const endOf = ({ startMs, durationMs, eventOffsetsMs }: Span) => startMs + Math.max(positive(durationMs), ...eventOffsetsMs);

export function niceStep(totalMs: number, intervals = GRID_INTERVALS) {
  const raw = Math.max(totalMs, 1) / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const multiplier = NICE_MULTIPLIERS.find((m) => m * magnitude >= raw) ?? 10;
  return multiplier * magnitude;
}

export function axisOf(spans: Span[]): Axis | undefined {
  if (!spans.length) return undefined;
  const startMs = Math.min(...spans.map((s) => s.startMs));
  const totalMs = Math.max(Math.max(...spans.map(endOf)) - startMs, 1);
  return { startMs, totalMs, gridStepMs: niceStep(totalMs) };
}

export function segmentsOf(phases: Phases | undefined): Segment[] {
  if (!phases) return [];
  const lead = positive(phases.blocked) + positive(phases.dns) + positive(phases.connect) + positive(phases.send);
  const parts: [Segment['kind'], number][] = [
    ['lead', lead],
    ['wait', positive(phases.wait)],
    ['receive', positive(phases.receive)],
  ];
  const total = lead + positive(phases.wait) + positive(phases.receive);
  if (total <= 0) return [];
  return parts.filter(([, ms]) => ms > 0).map(([kind, ms]) => ({ kind, share: ms / total }));
}

export function barOf(span: Span, axis: Axis): Bar {
  const toPct = (ms: number) => clamp((ms / axis.totalMs) * 100, 0, 100);
  const offsetMs = span.startMs - axis.startMs;
  const leftPct = toPct(offsetMs);
  const widthPct = span.isOpen ? 100 - leftPct : clamp(toPct(positive(span.durationMs)), 0, 100 - leftPct);
  return {
    offsetMs,
    leftPct,
    widthPct,
    isOpen: span.isOpen,
    segments: segmentsOf(span.phases),
    ticksPct: span.eventOffsetsMs.map((at) => toPct(offsetMs + at)),
  };
}

export const gridPct = (axis: Axis) => (axis.gridStepMs / axis.totalMs) * 100;

export type RulerMark = { pct: number; label: string };

const tidy = (n: number) => Number(n.toPrecision(12));

export const rulerLabel = (ms: number) => (ms < 1000 ? `${tidy(ms)} ms` : `${tidy(ms / 1000)} s`);

export function rulerOf(axis: Axis): RulerMark[] {
  const count = Math.floor(tidy(axis.totalMs / axis.gridStepMs));
  return Array.from({ length: count }, (_, i) => {
    const ms = (i + 1) * axis.gridStepMs;
    return { pct: (ms / axis.totalMs) * 100, label: rulerLabel(ms) };
  });
}
