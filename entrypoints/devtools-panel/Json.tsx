import { JsonViewer } from '@/components/ui/json-viewer';

const isContainer = (v: unknown): v is object => typeof v === 'object' && v !== null;

export function Value({ value, label }: { value: unknown; label: string }) {
  if (isContainer(value)) return <JsonViewer data={value} defaultExpandDepth={2} aria-label={label} />;
  return <pre className={`code j-${value === null ? 'lit' : typeof value}`}>{JSON.stringify(value)}</pre>;
}

export function Body({ text, label }: { text?: string; label: string }) {
  if (!text) return <p className="muted">Empty</p>;
  try {
    return <Value value={JSON.parse(text)} label={label} />;
  } catch {
    return <pre className="code">{text}</pre>;
  }
}
