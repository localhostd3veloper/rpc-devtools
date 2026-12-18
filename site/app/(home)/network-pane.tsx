import { cn } from '@/lib/cn';
import { networkRows, rawResponse } from './demo-data';

const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_48px_52px] items-center gap-3 px-3';

const SUBTABS = ['Headers', 'Payload', 'Preview', 'Response'];

export function NetworkPane() {
  return (
    <>
      <p className="sr-only">
        The Network tab lists one request named health,user.byId,team.list with a raw superjson response, and two GetUser requests that both returned
        HTTP 200.
      </p>
      <div
        aria-hidden="true"
        className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:grid-rows-1"
      >
        <div className="overflow-hidden border-b border-line md:border-r md:border-b-0">
          <div className={cn(ROW_GRID, 'h-7 bg-head text-xs text-ash')}>
            <span>Name</span>
            <span>Status</span>
            <span>Time</span>
          </div>
          {networkRows.map((row, index) => (
            <div
              key={index}
              className={cn(ROW_GRID, 'h-7.5 border-b border-rule bg-graphite whitespace-nowrap', index === 0 && 'bg-row-picked')}
            >
              <span className="truncate font-mono text-xs">{row.name}</span>
              <span>{row.status}</span>
              <span className="text-right tabular-nums">{row.time}</span>
            </div>
          ))}
        </div>
        <div className="min-w-0 overflow-hidden px-4 pb-4">
          <div className="-mx-4 mb-3 flex h-7 items-center gap-4 border-b border-line bg-head px-4 text-xs text-ash">
            {SUBTABS.map((name) => (
              <span key={name} className={cn(name === 'Response' && 'text-bone')}>
                {name}
              </span>
            ))}
          </div>
          <p className="font-mono text-xs leading-[1.6] break-all text-dim">{rawResponse}</p>
        </div>
      </div>
    </>
  );
}
