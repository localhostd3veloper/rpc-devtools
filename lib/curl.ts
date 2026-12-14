import type { RawRequest } from './call.ts';
import { MASK, isSecretKey, redactText, redactUrl } from './redact.ts';

const SKIPPED = /^(:|content-length$|host$|connection$|accept-encoding$)/i;
const BINARY = /[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/;

const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

const octal = (byte: number) => `\\${byte.toString(8).padStart(3, '0')}`;
const printfEscape = (s: string) =>
  s.replace(/[\\%]|[^\x20-\x7e]/g, (c) => {
    if (c === '\\') return '\\\\';
    if (c === '%') return '%%';
    const code = c.charCodeAt(0);
    return code <= 0xff ? octal(code) : [...new TextEncoder().encode(c)].map(octal).join('');
  });

export function toCurl(req: RawRequest, reveal: boolean): string {
  const lines = [`curl ${quote(reveal ? req.url : redactUrl(req.url))}`];
  if (req.method !== 'GET' && !(req.method === 'POST' && req.requestBody)) lines.push(`-X ${req.method}`);
  for (const [name, value] of Object.entries(req.requestHeaders ?? {})) {
    if (SKIPPED.test(name)) continue;
    lines.push(`-H ${quote(`${name}: ${reveal || !isSecretKey(name) ? value : MASK}`)}`);
  }
  const body = req.requestBody;
  const join = (all: string[]) => all.join(' \\\n  ');
  if (!body) return join(lines);
  if (BINARY.test(body)) return `printf ${quote(printfEscape(body))} | ${join([...lines, '--data-binary @-'])}`;
  return join([...lines, `--data-raw ${quote(reveal ? body : redactText(body))}`]);
}
