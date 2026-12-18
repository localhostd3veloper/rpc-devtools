'use client';

import { useState } from 'react';
import { demoCalls, type DemoCallId } from './demo-call-catalog';

export type DemoCallOutcome = { status: 'sending' } | { status: 'ok'; elapsedMs: number } | { status: 'failed'; code: string; elapsedMs: number };

const loadSenders = () => import('./demo-call-senders');

export function useDemoCalls() {
  //#region queries
  const [outcomes, setOutcomes] = useState<Partial<Record<DemoCallId, DemoCallOutcome>>>({});
  const isSendingAny = Object.values(outcomes).some((outcome) => outcome.status === 'sending');
  //#endregion

  //#region mutations
  const record = (id: DemoCallId, outcome: DemoCallOutcome) => setOutcomes((current) => ({ ...current, [id]: outcome }));

  async function send(id: DemoCallId) {
    record(id, { status: 'sending' });
    const startedAt = performance.now();
    const elapsedMs = () => Math.round(performance.now() - startedAt);
    const senders = await loadSenders().catch(() => undefined);
    if (!senders) return record(id, { status: 'failed', code: 'Could not load', elapsedMs: elapsedMs() });

    try {
      await senders.sendDemoCall(id);
      record(id, { status: 'ok', elapsedMs: elapsedMs() });
    } catch (error) {
      record(id, { status: 'failed', code: senders.errorCodeOf(error), elapsedMs: elapsedMs() });
    }
  }

  async function sendAll() {
    for (const call of demoCalls) await send(call.id);
  }

  function preload() {
    void loadSenders().catch(() => undefined);
  }
  //#endregion

  return { outcomes, isSendingAny, send, sendAll, preload };
}
