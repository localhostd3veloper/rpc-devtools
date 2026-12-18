'use client';

import { cn } from '@/lib/cn';
import { demoCalls } from './demo-call-catalog';
import { DemoCallRow } from './demo-call-row';
import { useDemoCalls } from './use-demo-calls';

export function DemoCallLauncher({ className }: { className?: string }) {
  const { outcomes, isSendingAny, send, sendAll, preload } = useDemoCalls();

  return (
    <div onPointerEnter={preload} onFocus={preload} className={cn('overflow-hidden rounded-xl border border-line bg-graphite shadow-float', className)}>
      <div className="flex items-center justify-between gap-4 border-b border-line bg-strip px-4 py-2.5">
        <span className="font-mono text-xs text-ash">Real calls to /rpc on this site</span>
        <button
          type="button"
          onClick={() => void sendAll()}
          disabled={isSendingAny}
          className="h-8 cursor-pointer rounded-md border border-signal bg-signal px-3 text-[13px] font-semibold text-ink transition-colors hover:border-signal-hover hover:bg-signal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none"
        >
          Send all
        </button>
      </div>
      <ul className="m-0 list-none px-4 py-1.5">
        {demoCalls.map((call) => (
          <DemoCallRow key={call.id} call={call} outcome={outcomes[call.id]} onSend={() => void send(call.id)} />
        ))}
      </ul>
    </div>
  );
}
