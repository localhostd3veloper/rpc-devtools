import type { Frame, RawRequest } from './call.ts';
import { fromSocketMessages, toSocketMessages, type SocketMessage } from './frames.ts';
import { isStreamRequest } from './live.ts';
import { readableBody } from './rpc-stream.ts';
import { MASK, isSecretKey, redact, redactText, redactUrl } from './redact.ts';

type Header = { name: string; value: string };

export type HarEntry = {
  request: { method: string; url: string; headers?: Header[]; postData?: { text?: string } };
  response: { status: number; headers?: Header[]; bodySize?: number; content?: { size?: number; text?: string; encoding?: string }; _error?: string | null };
  time: number;
  timings?: object;
  startedDateTime?: string;
  _webSocketMessages?: SocketMessage[];
};

const headerMap = (headers: Header[] | undefined) => Object.fromEntries((headers ?? []).map(({ name, value }) => [name.toLowerCase(), value]));

const bodyExpected = ({ request, response }: HarEntry) =>
  Math.max(response.content?.size ?? 0, response.bodySize ?? 0) > 0 ||
  Boolean(response._error) ||
  isStreamRequest(headerMap(request.headers));

function framesOf({ _webSocketMessages: messages, startedDateTime }: HarEntry): Frame[] | undefined {
  if (!Array.isArray(messages)) return undefined;
  return fromSocketMessages(messages, Date.parse(startedDateTime ?? '') || (messages[0]?.time ?? 0) * 1000);
}

export function toRaw(entry: HarEntry, content = entry.response.content?.text, encoding = entry.response.content?.encoding): RawRequest {
  const frames = framesOf(entry);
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
    ...(frames && { frames }),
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

export type Captured = { req: RawRequest; time: number; timings?: object; started?: string };

const harHeaders = (headers: Record<string, string> | undefined, reveal: boolean) =>
  Object.entries(headers ?? {}).map(([name, value]) => ({ name, value: reveal || !isSecretKey(name) ? value : MASK }));

function maskUrl(raw: string) {
  const url = new URL(raw);
  for (const [key, value] of url.searchParams) {
    try {
      url.searchParams.set(key, JSON.stringify(redact(JSON.parse(value))));
    } catch {
      continue;
    }
  }
  return redactUrl(url.toString());
}

export function writeHar(captured: Captured[], reveal: boolean, version: string): string {
  const mask = (body: string) => (reveal ? body : redactText(body));
  const entries = captured.map(({ req, time, timings, started }) => {
    const text = (body: string | undefined) => (body === undefined ? body : mask(readableBody(req, body)));
    const startedAt = started ?? new Date(0).toISOString();
    const frames = req.frames?.map((frame) => ({ ...frame, text: mask(frame.text) }));
    const responseBody = req.responseDropped ? undefined : req.responseEncoding ? req.responseBody : text(req.responseBody);
    return {
      startedDateTime: startedAt,
      time,
      request: {
        method: req.method,
        url: reveal ? req.url : maskUrl(req.url),
        httpVersion: '',
        headers: harHeaders(req.requestHeaders, reveal),
        queryString: [],
        cookies: [],
        headersSize: -1,
        bodySize: -1,
        ...(req.requestBody !== undefined && {
          postData: { mimeType: req.requestHeaders?.['content-type'] ?? '', text: text(req.requestBody) },
        }),
      },
      response: {
        status: req.status ?? 0,
        statusText: '',
        httpVersion: '',
        headers: harHeaders(req.responseHeaders, reveal),
        cookies: [],
        content: {
          size: req.responseBody.length,
          mimeType: req.responseHeaders?.['content-type'] ?? '',
          ...(responseBody !== undefined && { text: responseBody }),
          ...(req.responseEncoding && { encoding: req.responseEncoding }),
        },
        redirectURL: '',
        headersSize: -1,
        bodySize: -1,
        ...(req.responseDropped && { _error: 'DevTools did not keep this response body' }),
      },
      ...(frames && { _webSocketMessages: toSocketMessages(frames, Date.parse(startedAt)) }),
      cache: {},
      timings: timings ?? { send: 0, wait: time, receive: 0 },
    };
  });
  return JSON.stringify({ log: { version: '1.2', creator: { name: 'RPC Devtools', version }, entries } }, null, 2);
}
