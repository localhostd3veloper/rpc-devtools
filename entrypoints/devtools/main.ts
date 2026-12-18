import { createRelay, portName, PRESERVE_KEY, type CaptureEvent } from '@/lib/capture';
import type { HarEntry } from '@/lib/har';
import { DEVTOOLS_PORT, type LiveEvent } from '@/lib/live';

const tabId = chrome.devtools.inspectedWindow.tabId;
const relay = createRelay(() => localStorage.getItem(PRESERVE_KEY) === '1');
const panelPort = portName(tabId);

chrome.devtools.network.onRequestFinished.addListener((request) => {
  const entry = JSON.parse(JSON.stringify(request)) as HarEntry;
  relay.add(
    new Promise<CaptureEvent>((resolve) =>
      request.getContent((content, encoding) => resolve({ kind: 'request', entry, content: content ?? undefined, encoding })),
    ),
  );
});

chrome.devtools.network.onNavigated.addListener((url) => relay.add({ kind: 'navigated', url }));

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== panelPort) return;
  const send = (events: CaptureEvent[]) => port.postMessage(events);
  port.onDisconnect.addListener(() => relay.detach(send));
  relay.attach(send);
});

let retry = 250;
function connectLive() {
  const opened = Date.now();
  const port = chrome.runtime.connect({ name: `${DEVTOOLS_PORT}${tabId}` });
  port.onMessage.addListener((event: LiveEvent) => relay.add({ kind: 'live', event }));
  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    retry = Date.now() - opened < 1000 ? Math.min(retry * 2, 30_000) : 250;
    setTimeout(connectLive, retry);
  });
}
connectLive();

browser.devtools.panels.create('RPC', '/icon/32.png', '/devtools-panel.html');
