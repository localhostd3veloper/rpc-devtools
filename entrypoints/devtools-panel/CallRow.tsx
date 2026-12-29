import type { ReactNode } from 'react';
import type { Call } from '@/lib/call';
import type { Column } from '@/lib/columns';
import type { Bar } from '@/lib/waterfall';
import { redactUrl } from '@/lib/redact';
import { transportLabel } from './Events';
import { duration, eventCount, failed, httpNote, isQuietOk, isStillOpen, ms, nameOf, PROTOCOL, statusOf, type Row } from './rows';
import { WaterfallCell } from './WaterfallCell';

const Procedure = ({ name, protocol }: { name: string; protocol?: Call['protocol'] }) => {
  const cut = Math.max(name.lastIndexOf('/'), name.lastIndexOf('.')) + 1;
  return (
    <>
      <span className="proc-scope">{name.slice(0, cut)}</span>
      <span className={`proc-leaf ${protocol ?? 'plain'}`}>{name.slice(cut)}</span>
    </>
  );
};

const Cell = ({ main, sub, big }: { main: ReactNode; sub?: ReactNode; big: boolean }) =>
  big ? (
    <>
      <span className="cell-main">{main}</span>
      <span className="cell-sub">{sub ?? '\u00a0'}</span>
    </>
  ) : (
    main
  );

const stateClass = (row: Row) => {
  if (isStillOpen(row)) return 'state live';
  if (failed(row)) return 'state bad';
  return statusOf(row) === 'OK' || isQuietOk(row) ? 'state ok' : 'state';
};

type Props = { row: Row; columns: readonly Column[]; bar?: Bar; selected: boolean; pinned: boolean; hasMenu: boolean; big: boolean; reveal: boolean; onSelect: () => void; onHover: () => void };

export function CallRow({ row: r, columns, bar, selected, pinned, hasMenu, big, reveal, onSelect, onHover }: Props) {
  const url = new URL(r.req.url);
  return (
    <tr
      data-id={r.id}
      aria-selected={selected}
      data-pinned={pinned || undefined}
      data-menu={hasMenu || undefined}
      className={[failed(r) && 'failed', r.batch?.index === 0 && 'batch-start'].filter(Boolean).join(' ') || undefined}
      onClick={onSelect}
      onMouseEnter={onHover}
    >
      <td className="name" title={reveal ? r.req.url : redactUrl(r.req.url)}>
        <Cell big={big} main={<Procedure name={nameOf(r)} protocol={r.call?.protocol} />} sub={url.host + url.pathname} />
      </td>
      <td title={statusOf(r)}>
        <Cell big={big} main={<span className={stateClass(r)}>{isStillOpen(r) && <span className="live-dot" aria-hidden="true" />}{statusOf(r)}</span>} sub={httpNote(r)} />
      </td>
      {columns.includes('type') && (
        <td>
          <Cell
            big={big}
            main={r.call ? <span className={`badge ${r.call.protocol}`}>{PROTOCOL[r.call.protocol].label}</span> : <span className="muted">{r.req.method}</span>}
            sub={r.call ? (transportLabel(r.call) ?? r.req.method) : undefined}
          />
        </td>
      )}
      {columns.includes('batch') && (
        <td className="muted" title={r.call?.events && eventCount(r.call)}>
          {r.batch && <Cell big={big} main={`${r.batch.index + 1} of ${r.batch.size}`} />}
          {r.call?.events && <Cell big={big} main={eventCount(r.call).replace('message', 'msg')} />}
        </td>
      )}
      <td className="num muted" title={r.timings?.wait ? `Total ${ms(r.time)}, waiting for server ${ms(r.timings.wait)}` : undefined}>
        <Cell big={big} main={duration(r.time)} sub={r.timings?.wait ? ms(r.timings.wait) : undefined} />
      </td>
      {columns.includes('waterfall') && <WaterfallCell bar={bar} row={r} />}
    </tr>
  );
}
