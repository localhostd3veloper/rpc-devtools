import { Fragment } from 'react';
import { ms, type Timings } from './rows';

const PHASES = [
  ['blocked', 'Queued'],
  ['dns', 'DNS'],
  ['connect', 'Connect'],
  ['send', 'Send'],
  ['wait', 'Waiting for server'],
  ['receive', 'Download'],
] as const;

export function Timing({ timings }: { timings: Timings }) {
  let offset = 0;
  const phases = PHASES.map(([key, label]) => {
    const duration = Math.max(0, timings[key] ?? 0);
    const start = offset;
    offset += duration;
    return [label, duration, start] as const;
  }).filter(([, duration]) => duration > 0);
  if (!phases.length) return null;
  return (
    <>
      <h3>Timing</h3>
      <div className="timing">
        {phases.map(([label, duration, start]) => (
          <Fragment key={label}>
            <span className="timing-label">{label}</span>
            <span className="timing-track">
              <span className={`timing-bar ${label === 'Waiting for server' ? 'wait' : ''}`} style={{ left: `${(start / offset) * 100}%`, width: `${Math.max(1, (duration / offset) * 100)}%` }} />
            </span>
            <span className="timing-ms">{ms(duration)}</span>
          </Fragment>
        ))}
      </div>
    </>
  );
}
