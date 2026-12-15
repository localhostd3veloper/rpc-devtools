import { fromBinary, type DescMessage, type Registry } from '@bufbuild/protobuf';
import type { Call, RawRequest } from './call.ts';
import { base64, envelopesOf, messageReader, one, readAny, rpcPath, text } from './envelope.ts';
import { methodOf } from './schema.ts';

export const GRPC_STATUS = [
  'OK', 'CANCELLED', 'UNKNOWN', 'INVALID_ARGUMENT', 'DEADLINE_EXCEEDED', 'NOT_FOUND', 'ALREADY_EXISTS',
  'PERMISSION_DENIED', 'RESOURCE_EXHAUSTED', 'FAILED_PRECONDITION', 'ABORTED', 'OUT_OF_RANGE',
  'UNIMPLEMENTED', 'INTERNAL', 'UNAVAILABLE', 'DATA_LOSS', 'UNAUTHENTICATED',
];

const trailersOf = (payload: Uint8Array) =>
  Object.fromEntries(
    text(payload)
      .split(/\r?\n/)
      .map((line) => [line.slice(0, line.indexOf(':')).trim().toLowerCase(), line.slice(line.indexOf(':') + 1).trim()])
      .filter(([key]) => key),
  );

const errorOf = (status: number, trailers: Record<string, string>, registry?: Registry): Call['error'] => {
  const details = detailsOf(registry, trailers['grpc-status-details-bin']);
  return {
    code: GRPC_STATUS[status] ?? String(status),
    message: decodeURIComponent(trailers['grpc-message'] ?? ''),
    ...(details?.length && { details }),
  };
};

type Status = { details: { typeUrl: string; value: Uint8Array }[] };

const detailsOf = (registry: Registry | undefined, encoded: string | undefined) => {
  const bytes = encoded ? base64(encoded) : null;
  const desc = registry?.getMessage('google.rpc.Status');
  if (!bytes?.length || !desc) return undefined;
  try {
    const { details } = fromBinary(desc, bytes) as unknown as Status;
    return details.map(({ typeUrl, value }) => ({ type: typeUrl.replace(/^.*\//, ''), value: readAny(registry, typeUrl, value) }));
  } catch {
    return undefined;
  }
};

export function decodeGrpcWeb(req: RawRequest, registry?: Registry): Call[] | null {
  const type = req.responseHeaders?.['content-type'] ?? req.requestHeaders?.['content-type'] ?? '';
  if (!type.startsWith('application/grpc-web')) return null;
  const procedure = rpcPath(req.url);
  if (!procedure) return null;
  const isText = type.startsWith('application/grpc-web-text');
  const json = type.includes('+json');

  const request = envelopesOf(req.requestBody, { isBase64: isText, json });
  const response = envelopesOf(req.responseBody, { isBase64: isText || req.responseEncoding === 'base64', json });
  const method = methodOf(registry, procedure);
  const reader = messageReader(json, registry);
  const messages = (envelopes: typeof response, desc?: DescMessage) =>
    envelopes && one(envelopes.filter((e) => !(e.flag & 0x80)).map((e) => reader.read(e.payload, desc)));
  const input = messages(request, method?.input);
  const output = messages(response, method?.output);

  const trailers = { ...req.responseHeaders, ...Object.assign({}, ...(response ?? []).filter((e) => e.flag & 0x80).map((e) => trailersOf(e.payload))) };
  const status = trailers['grpc-status'] === undefined ? 0 : Number(trailers['grpc-status']);

  return [
    {
      protocol: 'grpc-web',
      procedure,
      ...(reader.inferred && { inferred: true }),
      input,
      output,
      error: status === 0 ? undefined : errorOf(status, trailers, registry),
    },
  ];
}
