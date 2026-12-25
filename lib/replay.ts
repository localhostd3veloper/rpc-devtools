import { fromJson, toBinary, type JsonValue, type Registry } from '@bufbuild/protobuf';
import superjson from 'superjson';
import type { Call, RawRequest } from './call.ts';
import { fromLatin1 } from './bytes.ts';
import { envelopesOf, latin1, text, toBase64, utf8 } from './envelope.ts';
import { methodOf } from './schema.ts';

const UNSENDABLE = /^(:|host$|content-length$|cookie$|origin$|referer$|user-agent$|accept-encoding$|connection$|sec-|priority$)/;
const TEXT_TYPE = /json|text|x-www-form-urlencoded|grpc-web-text/;
const ENVELOPED = /^application\/(grpc-web|connect)\+/;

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
  const type = req.requestHeaders?.['content-type'] ?? '';
  const bytes = TEXT_TYPE.test(type) && !ENVELOPED.test(type) ? null : latin1(req.requestBody);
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

type Encode = (input: unknown) => Uint8Array;

function encoderOf(call: Call, json: boolean, registry?: Registry): Encode | null {
  if (json) return (input) => utf8(JSON.stringify(input ?? {}));
  const desc = methodOf(registry, call.procedure)?.input;
  if (!desc || call.inferred) return null;
  return (input) => toBinary(desc, fromJson(desc, (input ?? {}) as JsonValue, { registry }));
}

function frame(payload: Uint8Array) {
  const bytes = new Uint8Array(5 + payload.length);
  new DataView(bytes.buffer).setUint32(1, payload.length);
  bytes.set(payload, 5);
  return bytes;
}

function envelopedWithInput(req: RawRequest, encode: Encode | null, input: unknown, { isBase64, json }: { isBase64: boolean; json: boolean }) {
  const sent = envelopesOf(req.requestBody, { isBase64, json });
  if (!encode || sent?.length !== 1 || sent[0]!.flag !== 0) return null;
  const bytes = frame(encode(input));
  return { ...req, requestBody: isBase64 ? toBase64(bytes) : fromLatin1(bytes) };
}

function grpcWebWithInput(req: RawRequest, call: Call, input: unknown, registry?: Registry): RawRequest | null {
  const type = req.requestHeaders?.['content-type'] ?? req.responseHeaders?.['content-type'] ?? '';
  const json = type.includes('+json');
  return envelopedWithInput(req, encoderOf(call, json, registry), input, { isBase64: type.startsWith('application/grpc-web-text'), json });
}

function connectWithInput(req: RawRequest, call: Call, input: unknown, registry?: Registry): RawRequest | null {
  const type = req.requestHeaders?.['content-type'] ?? '';
  if (type.startsWith('application/connect+')) {
    const json = type.includes('json');
    return envelopedWithInput(req, encoderOf(call, json, registry), input, { isBase64: false, json });
  }
  const url = new URL(req.url);
  const get = req.method === 'GET';
  const json = get ? url.searchParams.get('encoding') === 'json' : type.startsWith('application/json');
  const encode = encoderOf(call, json, registry);
  if (!encode || url.searchParams.has('compression')) return null;
  const bytes = encode(input);
  if (!get) return { ...req, requestBody: json ? text(bytes) : fromLatin1(bytes) };
  if (json && url.searchParams.get('base64') !== '1') {
    url.searchParams.set('message', text(bytes));
  } else {
    url.searchParams.set('message', toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
    url.searchParams.set('base64', '1');
  }
  return { ...req, url: url.toString() };
}

export function withInput(req: RawRequest, call: Call, index: number, input: unknown, registry?: Registry): RawRequest | null {
  if (call.protocol === 'trpc') return trpcWithInput(req, index, input);
  if (call.protocol === 'connect') return connectWithInput(req, call, input, registry);
  return grpcWebWithInput(req, call, input, registry);
}
