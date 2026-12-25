import { useEffect, useState } from 'react';
import { livePattern, type LiveCommand } from '@/lib/live';

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useLive(pageUrl: string, say: (message: string) => void) {
  const [liveFor, setLiveFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pattern = livePattern(pageUrl);
  const host = pattern ? new URL(pageUrl).hostname : '';
  const on = pattern !== null && liveFor === pattern;

  useEffect(() => {
    if (!pattern) return;
    let current = true;
    chrome.runtime
      .sendMessage<LiveCommand, { enabled?: boolean }>({ type: 'live-status', pattern })
      .then((reply) => current && reply?.enabled && setLiveFor(pattern))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [pattern]);

  const turnOff = async (target: string) => {
    await chrome.runtime.sendMessage<LiveCommand>({ type: 'live-disable', pattern: target });
    setLiveFor(null);
    say(`Live capture is off for ${host}. Reload the page to take the hook out of it.`);
  };

  const turnOn = async (target: string) => {
    const granted = await browser.permissions.request({ origins: [target] });
    if (!granted) return say(`Live capture needs access to ${host}. Nothing was changed.`);
    const reply = await chrome.runtime.sendMessage<LiveCommand, { enabled?: boolean; error?: string }>({
      type: 'live-enable',
      pattern: target,
      tabId: chrome.devtools.inspectedWindow.tabId,
    });
    if (!reply?.enabled) throw new Error(reply?.error ?? 'The extension did not answer.');
    setLiveFor(target);
    say(`Live capture is on for ${host}. Streamed tRPC batches, subscriptions, and Connect and gRPC-web streams now fill in as each result arrives.`);
  };

  const toggle = async () => {
    if (!pattern) return;
    setBusy(true);
    try {
      await (on ? turnOff(pattern) : turnOn(pattern));
    } catch (e) {
      say(`Live capture didn't start. ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return { pattern, host, on, busy, toggle };
}

export type Live = ReturnType<typeof useLive>;
