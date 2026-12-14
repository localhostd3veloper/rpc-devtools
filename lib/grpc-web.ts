import type { Call, RawRequest } from './call.ts';

const STATUS = [
  'OK', 'CANCELLED', 'UNKNOWN', 'INVALID_ARGUMENT', 'DEADLINE_EXCEEDED', 'NOT_FOUND', 'ALREADY_EXISTS',
  'PERMISSION_DENIED', 'RESOURCE_EXHAUSTED', 'FAILED_PRECONDITION', 'ABORTED', 'OUT_OF_RANGE',
  'UNIMPLEMENTED', 'INTERNAL', 'UNAVAILABLE', 'DATA_LOSS', 'UNAUTHENTICATED',
];
const MAX_HEX_BYTES = 2048;

type Frames = { messages: Uint8Array[]; trailers: Record<string, string> };

const latin1 = (s: string) => (/^[\0-\xff]*$/.test(s) ? Uint8Array.from(s, (c) => c.charCodeAt(0)) : null);
const utf8 = (s: string) => new TextEncoder().encode(s);
const base64 = (s: string) => {
  const chunks = s.replace(/\s/g, '').match(/[A-Za-z0-9+/]+=*/g) ?? [];
  try {
    return Uint8Array.from(chunks.map(atob).join(''), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
};

function parseFrames(bytes: Uint8Array | null): Frames | null {
  if (!bytes) return null;
  const messages: Uint8Array[] = [];
  const trailers: Record<string, string> = {};
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  while (at < bytes.length) {
    let flag = bytes[at]!;
    // A body read as UTF-8 text turns the 0x80 trailer flag into U+FFFD (EF BF BD).
    if (flag === 0xef && bytes[at + 1] === 0xbf && bytes[at + 2] === 0xbd) {
      flag = 0x80;
      at += 2;
    }
    if (at + 5 > bytes.length) return null;
    const end = at + 5 + view.getUint32(at + 1);
    if (end > bytes.length) return null;
    const payload = bytes.subarray(at + 5, end);
    if (flag & 0x80) {
      for (const line of new TextDecoder().decode(payload).split(/\r?\n/)) {
        const colon = line.indexOf(':');
        if (colon > 0) trailers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
      }
    } else {
      messages.push(payload);
    }
    at = end;
  }
  return { messages, trailers };
}

const framesOf = (body: string | undefined, text: boolean, encoding?: string): Frames | null => {
  if (!body) return { messages: [], trailers: {} };
  if (text || encoding === 'base64') return parseFrames(base64(body));
  return parseFrames(latin1(body)) ?? parseFrames(utf8(body));
};

const hex = (bytes: Uint8Array) => {
  const shown = [...bytes.subarray(0, MAX_HEX_BYTES)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
  return bytes.length > MAX_HEX_BYTES ? `${shown} … ${bytes.length - MAX_HEX_BYTES} more bytes` : shown;
};

const show = (json: boolean) => (bytes: Uint8Array) => {
  if (bytes.length === 0) return {};
  if (!json) return hex(bytes);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return hex(bytes);
  }
};

const one = <T>(items: T[]) => (items.length === 0 ? undefined : items.length === 1 ? items[0] : items);

export function decodeGrpcWeb(req: RawRequest): Call[] | null {
  const type = req.responseHeaders?.['content-type'] ?? req.requestHeaders?.['content-type'] ?? '';
  if (!type.startsWith('application/grpc-web')) return null;
  const text = type.startsWith('application/grpc-web-text');
  const json = type.includes('+json');

  const [service, method] = new URL(req.url).pathname.split('/').slice(-2);
  if (!service || !method) return null;

  const request = framesOf(req.requestBody, text);
  const response = framesOf(req.responseBody, text, req.responseEncoding);
  const trailers = { ...req.responseHeaders, ...response?.trailers };
  const status = trailers['grpc-status'] === undefined ? 0 : Number(trailers['grpc-status']);

  return [
    {
      protocol: 'grpc-web',
      procedure: `${service}/${method}`,
      input: request && one(request.messages.map(show(json))),
      output: response && one(response.messages.map(show(json))),
      error:
        status === 0
          ? undefined
          : { code: STATUS[status] ?? String(status), message: decodeURIComponent(trailers['grpc-message'] ?? '') },
    },
  ];
}
