import { DEVTOOLS_PORT, LIVE_PORT, LIVE_SCRIPTS, scriptIds, type LiveCommand, type LiveEvent } from '@/lib/live';

const HELD_LIMIT = 500;
const HELD_MS = 5000;

async function registered(pattern: string) {
  const ids = scriptIds(pattern);
  const scripts = await chrome.scripting.getRegisteredContentScripts({ ids: [ids.relay, ids.hook] });
  return scripts.length === 2;
}

async function enable(pattern: string, tabId: number) {
  const ids = scriptIds(pattern);
  if (!(await registered(pattern))) {
    await chrome.scripting.unregisterContentScripts({ ids: [ids.relay, ids.hook] }).catch(() => undefined);
    await chrome.scripting.registerContentScripts([
      { id: ids.relay, matches: [pattern], js: [LIVE_SCRIPTS.relay], runAt: 'document_start', world: 'ISOLATED', persistAcrossSessions: true },
      { id: ids.hook, matches: [pattern], js: [LIVE_SCRIPTS.hook], runAt: 'document_start', world: 'MAIN', persistAcrossSessions: true },
    ]);
  }
  await chrome.scripting.executeScript({ target: { tabId }, files: [LIVE_SCRIPTS.relay], world: 'ISOLATED' });
  await chrome.scripting.executeScript({ target: { tabId }, files: [LIVE_SCRIPTS.hook], world: 'MAIN' });
  return { enabled: true };
}

async function disable(pattern: string) {
  const ids = scriptIds(pattern);
  await chrome.scripting.unregisterContentScripts({ ids: [ids.relay, ids.hook] }).catch(() => undefined);
  await chrome.permissions.remove({ origins: [pattern] }).catch(() => false);
  return { enabled: false };
}

async function status(pattern: string) {
  const allowed = await chrome.permissions.contains({ origins: [pattern] });
  return { enabled: allowed && (await registered(pattern)) };
}

function run(command: LiveCommand) {
  switch (command.type) {
    case 'live-status':
      return status(command.pattern);
    case 'live-enable':
      return enable(command.pattern, command.tabId);
    case 'live-disable':
      return disable(command.pattern);
  }
}

export default defineBackground(() => {
  const devtools = new Map<number, chrome.runtime.Port>();
  const waiting = new Map<number, { at: number; event: LiveEvent }[]>();
  const forward = (tabId: number, event: LiveEvent) => {
    const port = devtools.get(tabId);
    if (port) return port.postMessage(event);
    const now = Date.now();
    const held = (waiting.get(tabId) ?? []).filter((h) => now - h.at < HELD_MS);
    held.push({ at: now, event });
    waiting.set(tabId, held.slice(-HELD_LIMIT));
  };

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name.startsWith(DEVTOOLS_PORT)) {
      const tabId = Number(port.name.slice(DEVTOOLS_PORT.length));
      devtools.set(tabId, port);
      const now = Date.now();
      for (const held of waiting.get(tabId) ?? []) if (now - held.at < HELD_MS) port.postMessage(held.event);
      waiting.delete(tabId);
      port.onDisconnect.addListener(() => {
        if (devtools.get(tabId) === port) devtools.delete(tabId);
      });
      return;
    }
    if (port.name !== LIVE_PORT) return;
    const tabId = port.sender?.tab?.id;
    if (tabId === undefined) return;
    port.onMessage.addListener((event: LiveEvent) => forward(tabId, event));
  });

  chrome.runtime.onMessage.addListener((command: LiveCommand, _sender, respond) => {
    if (!command?.type?.startsWith('live-')) return false;
    run(command).then(respond, (error: unknown) => respond({ enabled: false, error: error instanceof Error ? error.message : String(error) }));
    return true;
  });

  chrome.permissions.onRemoved.addListener(({ origins = [] }) => {
    for (const pattern of origins) {
      const ids = scriptIds(pattern);
      void chrome.scripting.unregisterContentScripts({ ids: [ids.relay, ids.hook] }).catch(() => undefined);
    }
  });
});
