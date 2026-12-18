import { createRelay, portName, PRESERVE_KEY, type CaptureEvent } from '@/lib/capture';
import type { HarEntry } from '@/lib/har';

const relay = createRelay(() => localStorage.getItem(PRESERVE_KEY) === '1');
const panelPort = portName(chrome.devtools.inspectedWindow.tabId);

chrome.devtools.network.onRequestFinished.addListener((request) => {
  const entry = JSON.parse(JSON.stringify(request)) as HarEntry;
  relay.add(
    new Promise<CaptureEvent>((resolve) =>
      request.getContent((content, encoding) => resolve({ kind: 'request', entry, content: content ?? undefined, encoding })),
    ),
  );
});

chrome.devtools.network.onNavigated.addListener(() => relay.add({ kind: 'navigated' }));

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== panelPort) return;
  const send = (events: CaptureEvent[]) => port.postMessage(events);
  port.onDisconnect.addListener(() => relay.detach(send));
  relay.attach(send);
});

browser.devtools.panels.create('RPC', '/icon/32.png', '/devtools-panel.html');
