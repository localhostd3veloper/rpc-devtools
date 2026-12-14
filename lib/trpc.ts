import superjson from 'superjson';
import type { Call, RawRequest } from './call.ts';

type ErrorShape = { message: string; code: number; data?: { code?: string } };
type Envelope = { result?: { data?: unknown }; error?: unknown };
type Wrapped = { json: unknown; meta?: unknown };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isEnvelope = (v: unknown): v is Envelope =>
  isObject(v) && Object.keys(v).length === 1 && ('result' in v || 'error' in v);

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

const unwrap = (v: unknown) =>
  isWrapped(v) ? toDisplay(superjson.deserialize(v as Parameters<typeof superjson.deserialize>[0])) : v;

export function decodeTrpc(req: RawRequest): Call[] | null {
  const body = parse(req.responseBody);
  const envelopes = Array.isArray(body) ? body : [body];
  if (!envelopes.length || !envelopes.every(isEnvelope)) return null;

  const url = new URL(req.url);
  const procedures = decodeURIComponent(url.pathname.split('/').pop() ?? '').split(',');
  const batched = url.searchParams.get('batch') === '1';
  if (batched !== Array.isArray(body) || procedures.length !== envelopes.length) return null;

  const rawInput = req.method === 'GET' ? url.searchParams.get('input') : req.requestBody;
  const input = parse(rawInput) as Record<string, unknown> | undefined;
  const inputOf = (i: number) => (batched ? input?.[i] : input);

  const transformed =
    envelopes.every((e) => isWrapped(e.result ? e.result.data : e.error)) &&
    procedures.every((_, i) => isWrapped(inputOf(i)));
  const decode = transformed ? unwrap : (v: unknown) => v;

  return procedures.map((procedure, i) => {
    const { result, error } = envelopes[i] ?? {};
    const err = decode(error) as ErrorShape | undefined;
    return {
      protocol: 'trpc',
      procedure,
      input: decode(inputOf(i)),
      output: decode(result?.data),
      error: err && { code: err.data?.code ?? String(err.code), message: err.message },
    };
  });
}
