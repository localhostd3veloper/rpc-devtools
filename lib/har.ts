import type { RawRequest } from './call.ts';

type Header = { name: string; value: string };

export type HarEntry = {
  request: { method: string; url: string; headers?: Header[]; postData?: { text?: string } };
  response: { status: number; headers?: Header[]; bodySize?: number; content?: { size?: number; text?: string; encoding?: string }; _error?: string | null };
  time: number;
  timings?: object;
};

const headerMap = (headers: Header[] | undefined) => Object.fromEntries((headers ?? []).map(({ name, value }) => [name.toLowerCase(), value]));

const bodyExpected = ({ request, response }: HarEntry) =>
  Math.max(response.content?.size ?? 0, response.bodySize ?? 0) > 0 ||
  Boolean(response._error) ||
  (request.headers ?? []).some((h) => h.name.toLowerCase() === 'trpc-accept' && h.value.includes('jsonl'));

export function toRaw(entry: HarEntry, content = entry.response.content?.text, encoding = entry.response.content?.encoding): RawRequest {
  return {
    method: entry.request.method,
    url: entry.request.url,
    status: entry.response.status,
    requestHeaders: headerMap(entry.request.headers),
    requestBody: entry.request.postData?.text,
    responseHeaders: headerMap(entry.response.headers),
    responseBody: content ?? '',
    responseEncoding: encoding || undefined,
    responseDropped: !content && bodyExpected(entry),
  };
}

export function readHar(text: string): HarEntry[] {
  let entries: unknown;
  try {
    entries = (JSON.parse(text) as { log?: { entries?: unknown } }).log?.entries;
  } catch {
    throw new Error("This file isn't valid JSON, so it can't be a HAR export.");
  }
  if (!Array.isArray(entries)) throw new Error('This JSON has no log.entries list, so it is not a HAR export.');
  return entries.filter((e): e is HarEntry => typeof e?.request?.url === 'string' && typeof e?.response?.status === 'number');
}
