import type { Frame, TimelineMark } from './call.ts';
import { toSocketMessages } from './frames.ts';
import type { HarEntry } from './har.ts';

export const LIVE_TAG = 'rpc-devtools:live';
export const LIVE_PORT = 'rpc-devtools:live';
export const DEVTOOLS_PORT = 'rpc-devtools:devtools:';
export const LIVE_SCRIPTS = { relay: 'live-relay.js', hook: 'live-hook.js' } as const;

type Headers = Record<string, string>;

export type LiveEvent =
  | { type: 'start'; id: string; method: string; url: string; requestHeaders: Headers; requestBody?: string; status: number; responseHeaders: Headers; startedAt: string }
  | { type: 'chunk'; id: string; text: string; at: number }
  | { type: 'socket'; id: string; url: string; startedAt: string }
  | { type: 'frame'; id: string; direction: Frame['direction']; text: string; at: number }
  | { type: 'end'; id: string; at: number; error?: string };

export type LiveCommand =
  | { type: 'live-status'; pattern: string }
  | { type: 'live-enable'; pattern: string; tabId: number }
  | { type: 'live-disable'; pattern: string };

export type LiveRecord = {
  entry: HarEntry;
  body: string;
  timeline: TimelineMark[];
  frames?: Frame[];
  done: boolean;
  har?: { entry: HarEntry; content?: string; encoding?: string };
  rowIds: number[];
};

export type LiveSource = {
  entry: HarEntry;
  content: string;
  encoding?: string;
  streaming?: 'open' | 'closed';
  timeline?: TimelineMark[];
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

function startRecord(entry: HarEntry, frames?: Frame[]): LiveRecord {
  return { entry, body: '', timeline: [], ...(frames && { frames }), done: false, rowIds: [] };
}

function startFetch(event: Extract<LiveEvent, { type: 'start' }>): LiveRecord {
  return startRecord({
    request: { method: event.method, url: event.url, headers: harHeaders(event.requestHeaders), ...(event.requestBody !== undefined && { postData: { text: event.requestBody } }) },
    response: { status: event.status, headers: harHeaders(event.responseHeaders) },
    time: 0,
    startedDateTime: event.startedAt,
  });
}

function startSocket(event: Extract<LiveEvent, { type: 'socket' }>): LiveRecord {
  const entry: HarEntry = { request: { method: 'GET', url: event.url, headers: [] }, response: { status: 101, headers: [] }, time: 0, startedDateTime: event.startedAt };
  return startRecord(entry, []);
}

export function applyLive(records: Map<string, LiveRecord>, event: LiveEvent): LiveRecord | undefined {
  if (event.type === 'start' || event.type === 'socket') {
    const record = event.type === 'start' ? startFetch(event) : startSocket(event);
    records.set(event.id, record);
    return record;
  }
  const record = records.get(event.id);
  if (!record || record.done) return undefined;
  record.entry.time = event.at;
  switch (event.type) {
    case 'chunk':
      record.body += event.text;
      record.timeline.push({ offset: record.body.length, at: event.at });
      break;
    case 'frame':
      record.frames?.push({ direction: event.direction, text: event.text, at: event.at });
      break;
    case 'end':
      record.done = true;
      break;
  }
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

const isEventStreamRecord = (record: LiveRecord) =>
  record.entry.response.headers?.some(({ name, value }) => name.toLowerCase() === 'content-type' && value.startsWith('text/event-stream')) ?? false;

function socketEntry(record: LiveRecord, frames: Frame[]): HarEntry {
  const entry = record.har?.entry ?? record.entry;
  const startedMs = Date.parse(record.entry.startedDateTime ?? '') || 0;
  return { ...entry, startedDateTime: record.entry.startedDateTime, _webSocketMessages: toSocketMessages(frames, startedMs) };
}

export function liveSource(record: LiveRecord): LiveSource {
  const { har, frames } = record;
  const streaming = record.done ? 'closed' : 'open';
  if (frames) return { entry: socketEntry(record, frames), content: '', streaming };
  if (har?.content && !(isEventStreamRecord(record) && record.body)) return { entry: har.entry, content: har.content, encoding: har.encoding };
  const timeline = isEventStreamRecord(record) ? { timeline: record.timeline } : {};
  return { entry: har?.entry ?? record.entry, content: record.body, streaming, ...timeline };
}
