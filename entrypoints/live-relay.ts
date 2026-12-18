import { LIVE_PORT, LIVE_TAG, type LiveEvent } from '@/lib/live';

type Relayed = typeof globalThis & { rpcDevtoolsRelay?: boolean };

export default defineUnlistedScript(() => {
  const scope = globalThis as Relayed;
  if (scope.rpcDevtoolsRelay) return;
  scope.rpcDevtoolsRelay = true;

  let port: chrome.runtime.Port | undefined;
  const open = () => {
    const next = chrome.runtime.connect({ name: LIVE_PORT });
    next.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (port === next) port = undefined;
    });
    return next;
  };
  const send = (event: LiveEvent, retry = true) => {
    try {
      port ??= open();
      port.postMessage(event);
    } catch {
      port = undefined;
      if (retry) send(event, false);
    }
  };

  window.addEventListener('message', (e: MessageEvent) => {
    if (e.source !== window) return;
    const event = (e.data as Record<string, LiveEvent> | null)?.[LIVE_TAG];
    if (event) send(event);
  });
});
