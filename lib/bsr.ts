import { BinaryReader, BinaryWriter, WireType } from '@bufbuild/protobuf/wire';
import { toBase64 } from './envelope.ts';
import type { SchemaSource } from './schema.ts';

export const BSR_ORIGIN = 'https://buf.build/*';
const ENDPOINT = 'https://buf.build/buf.reflect.v1beta1.FileDescriptorSetService/GetFileDescriptorSet';

export type ModuleRef = { module: string; version?: string };

export function parseModule(input: string): ModuleRef | null {
  const match = /^(?:https?:\/\/)?(?:buf\.build\/)?([\w.-]+\/[\w.-]+)(?:(?:\/tree\/|[:@])([\w./-]+))?$/.exec(input.trim());
  if (!match) return null;
  return { module: `buf.build/${match[1]}`, ...(match[2] && { version: match[2] }) };
}

const sourceName = ({ module, version }: ModuleRef) => (version ? `${module}:${version}` : module);

function encodeRequest({ module, version }: ModuleRef) {
  const writer = new BinaryWriter().tag(1, WireType.LengthDelimited).string(module);
  if (version) writer.tag(2, WireType.LengthDelimited).string(version);
  return writer.finish();
}

function descriptorSetOf(body: Uint8Array) {
  const reader = new BinaryReader(body);
  while (reader.pos < reader.len) {
    const [field, wireType] = reader.tag();
    if (field === 1 && wireType === WireType.LengthDelimited) return reader.bytes();
    reader.skip(wireType, field);
  }
  return null;
}

async function failure(res: Response, ref: ModuleRef, withToken: boolean) {
  const { code, message } = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
  if (code === 'unauthenticated') return 'The registry rejected that token. Create a new one at buf.build/settings/user.';
  if (code === 'not_found' && !withToken) return `${sourceName(ref)} wasn't found. If it is private, add a token and fetch again.`;
  return `The registry answered ${res.status}${message ? `: ${message}` : ''}.`;
}

export async function fetchModule(ref: ModuleRef, token = '', fetchFn: typeof fetch = fetch): Promise<SchemaSource> {
  const res = await fetchFn(ENDPOINT, {
    method: 'POST',
    headers: {
      'content-type': 'application/proto',
      'connect-protocol-version': '1',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: encodeRequest(ref),
  });
  if (!res.ok) throw new Error(await failure(res, ref, Boolean(token)));
  const set = descriptorSetOf(new Uint8Array(await res.arrayBuffer()));
  if (!set?.length) throw new Error(`The registry sent no files for ${sourceName(ref)}.`);
  return { name: sourceName(ref), base64: toBase64(set) };
}
