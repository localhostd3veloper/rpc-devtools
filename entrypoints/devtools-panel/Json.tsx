import type { ReactNode } from 'react';

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

export function Json({ value }: { value: unknown }) {
  const text = JSON.stringify(value, null, 2);
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    parts.push(text.slice(last, m.index));
    const cls = m[2] ? 'j-key' : m[1] ? 'j-str' : m[3] ? 'j-lit' : 'j-num';
    parts.push(
      <span key={m.index} className={cls}>
        {m[1] ?? m[0]}
      </span>,
    );
    if (m[2]) parts.push(m[2]);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <pre className="code">{parts}</pre>;
}

export function Body({ text }: { text?: string }) {
  if (!text) return <p className="muted">Empty</p>;
  try {
    return <Json value={JSON.parse(text)} />;
  } catch {
    return <pre className="code">{text}</pre>;
  }
}
