export const COLUMNS = ['status', 'type', 'batch', 'time'] as const;
export type Column = (typeof COLUMNS)[number];
export type Widths = Record<Column, number>;

export const DEFAULT_WIDTHS: Widths = { status: 172, type: 92, batch: 64, time: 64 };
export const MIN_WIDTH = 40;
const MAX_WIDTH = 600;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function resizeColumns(start: Widths, border: number, delta: number): Widths {
  if (border === 0) return { ...start, status: clamp(start.status - delta, MIN_WIDTH, MAX_WIDTH) };
  const left = COLUMNS[border - 1];
  const right = COLUMNS[border];
  if (!left || !right) return start;
  const d = clamp(delta, MIN_WIDTH - start[left], start[right] - MIN_WIDTH);
  return { ...start, [left]: start[left] + d, [right]: start[right] - d };
}

export function readWidths(saved: string | null): Widths {
  try {
    const parsed = JSON.parse(saved ?? '');
    return Object.fromEntries(
      COLUMNS.map((c) => [c, typeof parsed?.[c] === 'number' ? clamp(parsed[c], MIN_WIDTH, MAX_WIDTH) : DEFAULT_WIDTHS[c]]),
    ) as Widths;
  } catch {
    return DEFAULT_WIDTHS;
  }
}

export const NAME_SHARE = 0.4;

const SHRINK_ORDER: Column[] = ['status', 'batch', 'type', 'time'];

export function fitColumns(widths: Widths, total: number): Widths {
  const budget = total * (1 - NAME_SHARE);
  const sum = COLUMNS.reduce((s, c) => s + widths[c], 0);
  if (total <= 0 || sum <= budget) return widths;
  if (budget < COLUMNS.length * MIN_WIDTH) {
    return Object.fromEntries(COLUMNS.map((c) => [c, Math.floor((widths[c] * budget) / sum)])) as Widths;
  }
  const fitted = { ...widths };
  let excess = sum - budget;
  for (const c of SHRINK_ORDER) {
    const give = Math.min(excess, Math.max(0, fitted[c] - MIN_WIDTH));
    fitted[c] = Math.floor(fitted[c] - give);
    excess -= give;
  }
  return fitted;
}
