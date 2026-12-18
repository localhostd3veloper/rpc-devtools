import type { HarEntry } from './har.ts';

export const LIVE_TAG = 'rpc-devtools:live';
export const LIVE_PORT = 'rpc-devtools:live';
export const DEVTOOLS_PORT = 'rpc-devtools:devtools:';
export const LIVE_SCRIPTS = { relay: 'live-relay.js', hook: 'live-hook.js' } as const;

type Headers = Record<string, string>;

export type LiveEvent =
  | { type: 'start'; id: string; method: string; url: string; requestHeaders: Headers; requestBody?: string; status: number; responseHeaders: Headers; startedAt: string }
  | { type: 'chunk'; id: string; text: string; at: number }
  | { type: 'end'; id: string; at: number; error?: string };

export type LiveCommand =
  | { type: 'live-status'; pattern: string }
  | { type: 'live-enable'; pattern: string; tabId: number }
  | { type: 'live-disable'; pattern: string };

export type LiveRecord = {
  entry: HarEntry;
  body: string;
  done: boolean;
  har?: { entry: HarEntry; content?: string; encoding?: string };
  rowIds: number[];
};

export const isStreamRequest = (headers: Headers) =>
  [headers['trpc-accept'], headers.accept].some((value) => value?.includes('application/jsonl')) || headers['trpc-batch-mode'] === 'stream';

export function livePattern(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? `${protocol}//${hostname}/*` : null;
  } catch {
    return null;
  }
}

export const scriptIds = (pattern: string) => ({ relay: `live-relay ${pattern}`, hook: `live-hook ${pattern}` });

const harHeaders = (headers: Headers) => Object.entries(headers).map(([name, value]) => ({ name, value }));

export function applyLive(records: Map<string, LiveRecord>, event: LiveEvent): LiveRecord | undefined {
  if (event.type === 'start') {
    const record: LiveRecord = {
      entry: {
        request: { method: event.method, url: event.url, headers: harHeaders(event.requestHeaders), ...(event.requestBody !== undefined && { postData: { text: event.requestBody } }) },
        response: { status: event.status, headers: harHeaders(event.responseHeaders) },
        time: 0,
        startedDateTime: event.startedAt,
      },
      body: '',
      done: false,
      rowIds: [],
    };
    records.set(event.id, record);
    return record;
  }
  const record = records.get(event.id);
  if (!record || record.done) return undefined;
  record.entry.time = event.at;
  if (event.type === 'chunk') record.body += event.text;
  else record.done = true;
  return record;
}

export function claimHar(records: Map<string, LiveRecord>, entry: HarEntry, content?: string, encoding?: string): LiveRecord | undefined {
  for (const record of records.values()) {
    if (record.har || record.entry.request.method !== entry.request.method || record.entry.request.url !== entry.request.url) continue;
    record.har = { entry, content, encoding };
    return record;
  }
  return undefined;
}

export function liveSource(record: LiveRecord): { entry: HarEntry; content: string; encoding?: string; streaming?: 'open' | 'closed' } {
  const { har } = record;
  if (har?.content) return { entry: har.entry, content: har.content, encoding: har.encoding };
  return { entry: har?.entry ?? record.entry, content: record.body, streaming: record.done ? 'closed' : 'open' };
}
