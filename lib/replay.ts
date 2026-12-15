import superjson from 'superjson';
import type { Call, RawRequest } from './call.ts';
import { latin1 } from './envelope.ts';

const UNSENDABLE = /^(:|host$|content-length$|cookie$|origin$|referer$|user-agent$|accept-encoding$|connection$|sec-|priority$)/;
const TEXT_TYPE = /json|text|x-www-form-urlencoded|grpc-web-text/;

const parse = (text: string | null | undefined): unknown => {
  if (text == null || text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const isWrapped = (v: unknown) =>
  typeof v === 'object' && v !== null && 'json' in v && Object.keys(v).every((k) => k === 'json' || k === 'meta');

function bodyLiteral(req: RawRequest) {
  if (req.requestBody === undefined || req.method === 'GET' || req.method === 'HEAD') return 'undefined';
  const bytes = TEXT_TYPE.test(req.requestHeaders?.['content-type'] ?? '') ? null : latin1(req.requestBody);
  return bytes ? `new Uint8Array(${JSON.stringify([...bytes])})` : JSON.stringify(req.requestBody);
}

export function replayScript(req: RawRequest): string {
  const headers = Object.fromEntries(Object.entries(req.requestHeaders ?? {}).filter(([name]) => !UNSENDABLE.test(name.toLowerCase())));
  return `void fetch(${JSON.stringify(req.url)}, { method: ${JSON.stringify(req.method)}, headers: ${JSON.stringify(headers)}, body: ${bodyLiteral(req)} });`;
}

function trpcWithInput(req: RawRequest, index: number, input: unknown): RawRequest {
  const url = new URL(req.url);
  const batched = url.searchParams.get('batch') === '1';
  const procedure = decodeURIComponent(url.pathname.split('/').pop() ?? '').split(',')[index] ?? '';
  const sent = parse(req.method === 'GET' ? url.searchParams.get('input') : req.requestBody) as Record<number, unknown> | undefined;
  const value = isWrapped(batched ? sent?.[index] : sent) ? superjson.serialize(input) : input;
  url.pathname = url.pathname.replace(/[^/]*$/, encodeURIComponent(procedure));
  url.search = '';
  const encoded = value === undefined ? undefined : JSON.stringify(value);
  if (req.method === 'GET' && encoded !== undefined) url.searchParams.set('input', encoded);
  return { ...req, url: url.toString(), requestBody: req.method === 'GET' ? undefined : encoded };
}

function connectWithInput(req: RawRequest, input: unknown): RawRequest | null {
  const url = new URL(req.url);
  if (req.method === 'GET') {
    if (url.searchParams.get('encoding') !== 'json' || url.searchParams.get('base64') === '1') return null;
    url.searchParams.set('message', JSON.stringify(input));
    return { ...req, url: url.toString() };
  }
  if (!(req.requestHeaders?.['content-type'] ?? '').startsWith('application/json')) return null;
  return { ...req, requestBody: JSON.stringify(input) };
}

export function withInput(req: RawRequest, call: Call, index: number, input: unknown): RawRequest | null {
  if (call.protocol === 'trpc') return trpcWithInput(req, index, input);
  if (call.protocol === 'connect') return connectWithInput(req, input);
  return null;
}
