import { cn } from '@/lib/cn';
import type { DemoCall, DemoProtocol } from './demo-call-catalog';
import type { DemoCallOutcome } from './use-demo-calls';

const PROTOCOL_BADGE: Record<DemoProtocol, string> = {
  tRPC: 'bg-trpc/14 text-trpc',
  Connect: 'bg-connect/14 text-connect',
  'gRPC-web': 'bg-grpc/14 text-grpc',
};

function OutcomeLabel({ outcome }: { outcome?: DemoCallOutcome }) {
  if (!outcome) return null;

  switch (outcome.status) {
    case 'sending':
      return <span className="text-dim">Sending…</span>;
    case 'ok':
      return <span className="text-grpc">OK · {outcome.elapsedMs} ms</span>;
    case 'failed':
      return (
        <span className="text-fail">
          {outcome.code} · {outcome.elapsedMs} ms
        </span>
      );
  }
}

export function DemoCallRow({
  call,
  outcome,
  onSend,
  className,
}: {
  call: DemoCall;
  outcome?: DemoCallOutcome;
  onSend: () => void;
  className?: string;
}) {
  const isSending = outcome?.status === 'sending';

  return (
    <li className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-t border-rule py-3 first:border-t-0', className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className={cn('shrink-0 rounded px-1.5 py-px text-[11px] font-semibold', PROTOCOL_BADGE[call.protocol])}>{call.protocol}</span>
          <span className="truncate font-medium text-bone">{call.label}</span>
        </div>
        <div className="flex flex-wrap gap-x-3 font-mono text-xs">
          <span className="truncate text-ash">{call.procedure}</span>
          <span aria-live="polite">
            <OutcomeLabel outcome={outcome} />
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onSend}
        disabled={isSending}
        aria-label={`Send ${call.label}`}
        className="h-8 cursor-pointer rounded-md border border-line px-3 text-[13px] font-semibold text-bone transition-colors hover:border-ash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:cursor-wait disabled:text-ash motion-reduce:transition-none"
      >
        Send
      </button>
    </li>
  );
}
