export type ByteRange = { start: number; end: number };

export function parseByteRange(header: string, sizeBytes: number): ByteRange | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, first, last] = match;
  if (!first && !last) return null;

  const start = first ? Number(first) : Math.max(sizeBytes - Number(last), 0);
  const end = first && last ? Math.min(Number(last), sizeBytes - 1) : sizeBytes - 1;
  return start <= end && start < sizeBytes ? { start, end } : null;
}
