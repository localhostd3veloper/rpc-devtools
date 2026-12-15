import type { DescMessage, Registry } from '@bufbuild/protobuf';
import { inferMessage } from './protobuf.ts';
import { typedMessage } from './schema.ts';

export type Envelope = { flag: number; payload: Uint8Array };

const MAX_HEX_BYTES = 2048;
const REPLACEMENT = '�';

export const latin1 = (s: string) => (/^[\0-\xff]*$/.test(s) ? Uint8Array.from(s, (c) => c.charCodeAt(0)) : null);
export const utf8 = (s: string) => new TextEncoder().encode(s);
export const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

export function base64(s: string): Uint8Array | null {
  const chunks = s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/').match(/[A-Za-z0-9+/]+=*/g) ?? [];
  try {
    return Uint8Array.from(chunks.map(atob).join(''), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export function fromLatin1(bytes: Uint8Array) {
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return binary;
}

export const toBase64 = (bytes: Uint8Array) => btoa(fromLatin1(bytes));

export function hex(bytes: Uint8Array) {
  const shown = [...bytes.subarray(0, MAX_HEX_BYTES)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
  return bytes.length > MAX_HEX_BYTES ? `${shown} … ${bytes.length - MAX_HEX_BYTES} more bytes` : shown;
}

export function parseJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

export function parseEnvelopes(bytes: Uint8Array | null): Envelope[] | null {
  if (!bytes) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const envelopes: Envelope[] = [];
  for (let at = 0; at < bytes.length; ) {
    if (at + 5 > bytes.length) return null;
    const end = at + 5 + view.getUint32(at + 1);
    if (end > bytes.length) return null;
    envelopes.push({ flag: bytes[at]!, payload: bytes.subarray(at + 5, end) });
    at = end;
  }
  return envelopes;
}

function jsonEnd(s: string, from: number): number {
  const open = s[from];
  if (open !== '{' && open !== '[') return -1;
  let depth = 0;
  let inString = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && --depth === 0) return i + 1;
  }
  return -1;
}

// A body saved as UTF-8 text (HAR exports, some capture tools) turns any envelope byte
// >= 0x80, such as a 0x80 trailer flag or a length byte, into U+FFFD, so lengths can't be trusted.
function parseJsonEnvelopes(s: string): Envelope[] | null {
  const envelopes: Envelope[] = [];
  for (let at = 0; at < s.length; ) {
    const flag = s[at] === REPLACEMENT ? 0x80 : s.charCodeAt(at);
    const start = at + 5;
    const end = flag & 0x80 ? s.length : jsonEnd(s, start);
    if (start > s.length || end < 0) return null;
    envelopes.push({ flag, payload: utf8(s.slice(start, end)) });
    at = end;
  }
  return envelopes;
}

export function envelopesOf(body: string | undefined, { isBase64, json }: { isBase64: boolean; json: boolean }) {
  if (!body) return [];
  if (isBase64) return parseEnvelopes(base64(body));
  return parseEnvelopes(latin1(body)) ?? parseEnvelopes(utf8(body)) ?? (json ? parseJsonEnvelopes(body) : null);
}

export function messageReader(json: boolean, registry?: Registry) {
  let inferred = false;
  return {
    read(bytes: Uint8Array, desc?: DescMessage): unknown {
      if (json) return parseJson(text(bytes)) ?? hex(bytes);
      const typed = desc && registry ? typedMessage(registry, desc, bytes) : undefined;
      if (typed !== undefined) return typed;
      inferred = true;
      if (bytes.length === 0) return {};
      return inferMessage(bytes) ?? hex(bytes);
    },
    get inferred() {
      return inferred;
    },
  };
}

export const readAny = (registry: Registry | undefined, typeName: string, bytes: Uint8Array) =>
  messageReader(false, registry).read(bytes, registry?.getMessage(typeName.replace(/^.*\//, '')));

export const one = <T>(items: T[]) => (items.length === 0 ? undefined : items.length === 1 ? items[0] : items);

export const rpcPath = (url: string) => {
  const [service, method] = new URL(url).pathname.split('/').slice(-2);
  return service && method && service.includes('.') ? `${service}/${method}` : null;
};
