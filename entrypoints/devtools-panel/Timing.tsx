import { Fragment } from 'react';
import { ms, phasesOf, type Timings } from './rows';

export function Timing({ timings }: { timings?: Timings }) {
  const phases = phasesOf(timings);
  const totalMs = phases.reduce((sum, { durationMs }) => sum + durationMs, 0);
  return (
    <section className="detail-pane" aria-label="Timing" tabIndex={0}>
      <div className="timing">
        {phases.map(({ label, durationMs, startMs }) => (
          <Fragment key={label}>
            <span className="timing-label">{label}</span>
            <span className="timing-track">
              <span className={`timing-bar ${label === 'Waiting for server' ? 'wait' : ''}`} style={{ left: `${(startMs / totalMs) * 100}%`, width: `${Math.max(1, (durationMs / totalMs) * 100)}%` }} />
            </span>
            <span className="timing-ms">{ms(durationMs)}</span>
          </Fragment>
        ))}
      </div>
    </section>
  );
}
