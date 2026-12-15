import superjson from 'superjson';
import type { Call, RawRequest } from './call.ts';
import { hex, latin1, utf8 } from './envelope.ts';

type ErrorShape = { message: string; code: number; data?: { code?: string } };
type Envelope = { result?: { data?: unknown }; error?: unknown };
type Wrapped = { json: unknown; meta?: unknown };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isEnvelope = (v: unknown): v is Envelope =>
  isObject(v) && Object.keys(v).length === 1 && ('result' in v || 'error' in v);

const isIndexed = (v: unknown): v is Record<string, unknown> =>
  isObject(v) && !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => /^\d+$/.test(k));

const isWrapped = (v: unknown): v is Wrapped =>
  isObject(v) && 'json' in v && Object.keys(v).every((k) => k === 'json' || k === 'meta');

const parse = (text: string | null | undefined): unknown => {
  if (text == null || text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

function toDisplay(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return `${value}n`;
  if (value instanceof Set) return [...value].map(toDisplay);
  if (value instanceof Map) {
    const entries = [...value].map(([k, v]) => [toDisplay(k), toDisplay(v)] as const);
    return entries.every(([k]) => typeof k === 'string') ? Object.fromEntries(entries) : entries;
  }
  if (value instanceof RegExp || value instanceof URL) return String(value);
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (Array.isArray(value)) return value.map(toDisplay);
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toDisplay(v)]));
  return value;
}

const deserialize = (v: Wrapped) => superjson.deserialize(v as Parameters<typeof superjson.deserialize>[0]);
const unwrap = (v: unknown) => (isWrapped(v) ? toDisplay(deserialize(v)) : v);

type Declaration = [key: string | number | null, kind: number, chunk: number];

function hydrateJsonl(lines: unknown[]): unknown[] | null {
  const [head, ...rest] = lines;
  if (!isObject(head) || Array.isArray(head)) return null;
  const keys = Object.keys(head);
  if (!keys.length || !keys.every((k, i) => k === String(i))) return null;

  const chunks = new Map<number, [status: number, encoded: unknown][]>();
  for (const line of rest) {
    if (!Array.isArray(line) || typeof line[0] !== 'number') return null;
    chunks.set(line[0], [...(chunks.get(line[0]) ?? []), [line[1], line[2]]]);
  }

  const hydrate = (encoded: unknown): unknown => {
    if (!Array.isArray(encoded) || !Array.isArray(encoded[0])) return undefined;
    let value: unknown = encoded[0][0];
    for (const [key, kind, chunk] of encoded.slice(1) as Declaration[]) {
      const parts = chunks.get(chunk) ?? [];
      const sub = kind === 0 ? hydrate(parts[0]?.[1]) : parts.filter(([status]) => status === 0).map(([, v]) => hydrate(v));
      if (key === null) value = sub;
      else if (isObject(value)) value[key] = sub;
    }
    return value;
  };
  return keys.map((k) => hydrate(head[k]));
}

const byteLength = (s: string) => (latin1(s) ?? utf8(s)).length;

function multipart(body: string, contentType: string): Record<string, unknown> | undefined {
  const boundary = /boundary="?([^";]+)"?/.exec(contentType)?.[1];
  if (!boundary) return undefined;
  const form: Record<string, unknown> = {};
  for (const part of body.split(`--${boundary}`).slice(1, -1)) {
    const split = part.indexOf('\r\n\r\n');
    const head = part.slice(0, split);
    const content = part.slice(split + 4, part.endsWith('\r\n') ? -2 : undefined);
    const name = /name="([^"]*)"/.exec(head)?.[1] ?? '';
    const filename = /filename="([^"]*)"/.exec(head)?.[1];
    const type = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1];
    const value = filename === undefined ? content : { file: filename, type, size: byteLength(content) };
    form[name] = name in form ? [form[name], value].flat() : value;
  }
  return form;
}

function nonJsonInput(req: RawRequest): unknown {
  const type = req.requestHeaders?.['content-type'] ?? '';
  const body = req.requestBody;
  if (type.startsWith('multipart/form-data')) return body === undefined ? 'FormData (DevTools did not capture the body)' : multipart(body, type);
  if (/^(application\/octet-stream|image\/|audio\/|video\/)/.test(type)) {
    if (body === undefined) return `${type} body (DevTools did not capture it)`;
    const bytes = latin1(body) ?? utf8(body);
    return { type, size: bytes.length, bytes: hex(bytes) };
  }
  return undefined;
}

type Body = { envelopes: unknown[]; isArray: boolean; deserialized: boolean };

function readBody(text: string): Body | null {
  const body = parse(text);
  if (Array.isArray(body)) return { envelopes: body, isArray: true, deserialized: false };
  if (isIndexed(body)) return { envelopes: Object.keys(body).map((_, i) => body[i]), isArray: true, deserialized: false };
  if (body !== undefined) return { envelopes: [body], isArray: false, deserialized: false };
  const lines = text.split('\n').filter((line) => line.trim()).map(parse);
  if (lines.length < 2 || lines.some((line) => line === undefined)) return null;
  const deserialized = lines.every(isWrapped);
  const envelopes = hydrateJsonl(deserialized ? lines.map((line) => deserialize(line as Wrapped)) : lines);
  return envelopes && { envelopes, isArray: true, deserialized };
}

export function decodeTrpc(req: RawRequest): Call[] | null {
  const url = new URL(req.url);
  const procedures = decodeURIComponent(url.pathname.split('/').pop() ?? '').split(',');
  const batched = url.searchParams.get('batch') === '1';

  const dropped = req.responseDropped && !req.responseBody;
  const body = dropped ? null : readBody(req.responseBody);
  if (body) {
    if (!body.envelopes.length || !body.envelopes.every(isEnvelope)) return null;
    if (batched !== body.isArray || procedures.length !== body.envelopes.length) return null;
  } else if (!dropped || !/\/trpc\//.test(url.pathname)) {
    return null;
  }
  const envelopes = (body?.envelopes ?? []) as Envelope[];

  const fileInput = req.method === 'POST' && !batched ? nonJsonInput(req) : undefined;
  const rawInput = req.method === 'GET' ? url.searchParams.get('input') : req.requestBody;
  const input = fileInput === undefined ? (parse(rawInput) as Record<string, unknown> | undefined) : undefined;
  const inputOf = (i: number) => (batched ? input?.[i] : input);

  const inputsWrapped = fileInput !== undefined || procedures.every((_, i) => isWrapped(inputOf(i)));
  const transformed =
    !body || body.deserialized
      ? inputsWrapped
      : inputsWrapped && envelopes.every((e) => isWrapped(e.result ? e.result.data : e.error));
  const decodeInput = transformed ? unwrap : (v: unknown) => v;
  const decodeResult = body?.deserialized ? toDisplay : decodeInput;

  return procedures.map((procedure, i) => {
    const { result, error } = envelopes[i] ?? {};
    const err = decodeResult(error) as ErrorShape | undefined;
    return {
      protocol: 'trpc',
      procedure,
      input: fileInput ?? decodeInput(inputOf(i)),
      output: decodeResult(result?.data),
      error: err && { code: err.data?.code ?? String(err.code), message: err.message },
    };
  });
}
