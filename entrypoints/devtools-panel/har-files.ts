import type { Registry } from '@bufbuild/protobuf';
import { readHar, writeHar } from '@/lib/har';
import { rowsOf, type Row } from './rows';

const REVOKE_AFTER_MS = 1000;

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export async function openHarFile(file: File, registry: Registry): Promise<{ added: Row[]; message: string }> {
  try {
    const entries = readHar(await file.text());
    const added = entries.flatMap((entry) => rowsOf({ entry }, registry));
    const calls = added.filter((r) => r.call).length;
    return { added, message: `Opened ${file.name}: ${plural(calls, 'call')} from ${plural(entries.length, 'request')}.` };
  } catch (e) {
    return { added: [], message: `${file.name} didn't open. ${e instanceof Error ? e.message : String(e)}` };
  }
}

export function downloadHar(rows: Row[], reveal: boolean) {
  const requests = [...new Map(rows.map((r) => [r.req, r])).values()];
  const har = writeHar(requests, reveal, chrome.runtime.getManifest().version);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([har], { type: 'application/json' }));
  link.download = `rpc-devtools-${new Date().toISOString().replace(/[:.]/g, '-')}.har`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), REVOKE_AFTER_MS);
  const count = plural(requests.length, 'request');
  return reveal ? `Saved ${count} with secrets shown.` : `Saved ${count}. Secrets are masked; turn on Show secrets before saving to keep them.`;
}
