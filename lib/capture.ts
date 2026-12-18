import type { HarEntry } from './har.ts';
import type { LiveEvent } from './live.ts';

export type CaptureEvent =
  | { kind: 'request'; entry: HarEntry; content?: string; encoding?: string }
  | { kind: 'navigated'; url?: string }
  | { kind: 'live'; event: LiveEvent };
type Send = (events: CaptureEvent[]) => void;

export const PRESERVE_KEY = 'rpc-devtools:preserve';
export const BACKLOG_LIMIT = 1000;
export const portName = (tabId: number) => `rpc-devtools:panel:${tabId}`;

export function createRelay(preserve: () => boolean) {
  let tail: Promise<void> = Promise.resolve();
  let backlog: CaptureEvent[] = [];
  let send: Send | undefined;

  const hold = (event: CaptureEvent) => {
    if (event.kind === 'navigated' && !preserve()) backlog = [];
    backlog.push(event);
    if (backlog.length > BACKLOG_LIMIT) backlog.splice(0, backlog.length - BACKLOG_LIMIT);
  };

  const deliver = (event: CaptureEvent) => {
    if (!send) return hold(event);
    try {
      send([event]);
    } catch {
      send = undefined;
      hold(event);
    }
  };

  return {
    add(event: CaptureEvent | Promise<CaptureEvent>) {
      tail = Promise.all([tail, event]).then(([, e]) => deliver(e)).catch(() => undefined);
      return tail;
    },
    attach(next: Send) {
      send = next;
      const pending = backlog;
      backlog = [];
      if (pending.length) next(pending);
    },
    detach(next: Send) {
      if (send === next) send = undefined;
    },
  };
}
