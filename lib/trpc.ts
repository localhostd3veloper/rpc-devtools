import type { Call, RawRequest } from './call.ts';

type Envelope = {
  result?: { data?: unknown };
  error?: { message: string; code: number; data?: { code?: string } };
};

const isEnvelope = (v: unknown): v is Envelope =>
  typeof v === 'object' &&
  v !== null &&
  Object.keys(v).length === 1 &&
  ('result' in v || 'error' in v);

const parse = (text: string | null | undefined): unknown => {
  if (text == null || text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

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

  return procedures.map((procedure, i) => {
    const { result, error } = envelopes[i] ?? {};
    return {
      protocol: 'trpc',
      procedure,
      input: batched ? input?.[i] : input,
      output: result?.data,
      error: error && { code: error.data?.code ?? String(error.code), message: error.message },
    };
  });
}
