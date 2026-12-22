import { diff } from '@/lib/diff';
import { redact } from '@/lib/redact';
import { nameOf, type Row } from './rows';

const PREVIEW_LIMIT = 120;
const CHANGE_LIMIT = 200;

const comparable = ({ call, req, httpStatus }: Row) =>
  call ? { input: call.input, ...(call.error ? { error: call.error } : { output: call.output }) } : { status: httpStatus, requestBody: req.requestBody, responseBody: req.responseBody };

const preview = (v: unknown) => {
  if (v === undefined) return '(none)';
  const text = JSON.stringify(v);
  return text.length > PREVIEW_LIMIT ? `${text.slice(0, PREVIEW_LIMIT - 1)}…` : text;
};

type Props = { pinned: Row; row: Row; reveal: boolean; onShow: () => void };

export function Compare({ pinned, row, reveal, onShow }: Props) {
  const shown = (r: Row) => (reveal ? comparable(r) : redact(comparable(r)));
  const changes = diff(shown(pinned), shown(row));
  return (
    <>
      <h3>
        Compared with pinned{' '}
        <button type="button" className="link" onClick={onShow} title="Show the pinned call">
          {nameOf(pinned)}
        </button>
      </h3>
      {changes.length ? (
        <ul className="changes">
          {changes.slice(0, CHANGE_LIMIT).map((c) => (
            <li key={c.path}>
              <code className="change-path">{c.path || '(whole value)'}</code>
              <code className={c.before === undefined ? 'change-none' : 'change-before'}>{preview(c.before)}</code>
              <code className={c.after === undefined ? 'change-none' : 'change-after'}>{preview(c.after)}</code>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Same {row.call ? 'input and result' : 'status and bodies'} as the pinned call.</p>
      )}
    </>
  );
}
