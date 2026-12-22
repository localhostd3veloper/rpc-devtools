import type { Bar } from '@/lib/waterfall';
import { eventCount, ms, PHASES, type Row } from './rows';

const startLine = (bar: Bar) => (bar.offsetMs > 0 ? `Started ${ms(bar.offsetMs)} after the first call shown` : 'First call shown');

const phaseLines = (row: Row) =>
  row.call?.transport === 'websocket' || !row.timings
    ? []
    : PHASES.flatMap(([key, label]) => {
        const duration = row.timings?.[key] ?? 0;
        return duration > 0 ? [`${label}: ${ms(duration)}`] : [];
      });

const describe = (bar: Bar, row: Row) => {
  const events = row.call?.events?.length ? `, ${eventCount(row.call.events.length)}` : '';
  const total = bar.isOpen ? `Still open${events}` : `Took ${ms(row.time)}${events}`;
  return [startLine(bar), total, ...phaseLines(row)].join('\n');
};

export function WaterfallCell({ bar, row }: { bar?: Bar; row: Row }) {
  if (!bar) return <td className="waterfall" />;
  return (
    <td className="waterfall" title={describe(bar, row)}>
      <span className="wf-track">
        <span className={bar.isOpen ? 'wf-bar open' : 'wf-bar'} style={{ left: `${bar.leftPct}%`, width: `${bar.widthPct}%` }}>
          {bar.segments.length ? bar.segments.map((s) => <span key={s.kind} className={`wf-seg ${s.kind}`} style={{ flexGrow: s.share }} />) : <span className="wf-seg wait" style={{ flexGrow: 1 }} />}
        </span>
        {bar.ticksPct.map((at, i) => (
          <span key={i} className="wf-tick" style={{ left: `${at}%` }} />
        ))}
      </span>
    </td>
  );
}
