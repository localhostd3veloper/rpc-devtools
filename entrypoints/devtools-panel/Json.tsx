import { JsonViewer } from '@/components/ui/json-viewer';
import { redact, redactText } from '@/lib/redact';

const SEARCH_THRESHOLD = 600;

const isContainer = (v: unknown): v is object => typeof v === 'object' && v !== null;

export function Value({ value, label, reveal }: { value: unknown; label: string; reveal: boolean }) {
  const shown = reveal ? value : redact(value);
  if (isContainer(shown) && !Object.keys(shown).length) {
    return <pre className="code muted">{Array.isArray(shown) ? '[]' : '{}'}</pre>;
  }
  if (!isContainer(shown)) {
    return <pre className={`code j-${shown === null ? 'lit' : typeof shown}`}>{JSON.stringify(shown)}</pre>;
  }
  return (
    <JsonViewer
      data={shown}
      defaultExpandDepth={2}
      aria-label={label}
      searchable={JSON.stringify(shown).length > SEARCH_THRESHOLD}
    />
  );
}

export function Body({ text, label, reveal }: { text?: string; label: string; reveal: boolean }) {
  if (!text) return <p className="muted">Empty</p>;
  try {
    return <Value value={JSON.parse(text)} label={label} reveal={reveal} />;
  } catch {
    return <pre className="code">{reveal ? text : redactText(text)}</pre>;
  }
}
