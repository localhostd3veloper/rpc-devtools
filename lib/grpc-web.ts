import { fromBinary, type DescMessage, type DescMethod, type Registry } from '@bufbuild/protobuf';
import type { Call, RawRequest } from './call.ts';
import { base64, envelopesOf, messageReader, one, readAny, rpcPath, text } from './envelope.ts';
import { streamFields, type StreamMessage } from './rpc-stream.ts';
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

function liveFields(req: RawRequest, method: DescMethod | undefined, messages: StreamMessage[], hasEnded: boolean): Partial<Call> {
  if (!req.streaming) return {};
  const isUnanswered = !hasEnded && messages.length === 0;
  const isServerStream = method ? method.methodKind === 'server_streaming' : messages.length > 1 || (!hasEnded && messages.length === 1);
  if (isServerStream) return streamFields(req, messages, hasEnded);
  return isUnanswered ? { pending: true } : {};
}

export function decodeGrpcWeb(req: RawRequest, registry?: Registry): Call[] | null {
  const type = req.responseHeaders?.['content-type'] ?? req.requestHeaders?.['content-type'] ?? '';
  if (!type.startsWith('application/grpc-web')) return null;
  const procedure = rpcPath(req.url);
  if (!procedure) return null;
  const isText = type.startsWith('application/grpc-web-text');
  const json = type.includes('+json');

  const request = envelopesOf(req.requestBody, { isBase64: isText, json });
  const response = envelopesOf(req.responseBody, { isBase64: isText || req.responseEncoding === 'base64', json, partial: req.streaming !== undefined });
  const method = methodOf(registry, procedure);
  const reader = messageReader(json, registry);
  const messages = (envelopes: typeof response, desc?: DescMessage) =>
    envelopes?.filter((e) => !(e.flag & 0x80)).map((e) => ({ value: reader.read(e.payload, desc), end: e.end }));
  const inputs = messages(request, method?.input);
  const outputs = messages(response, method?.output);
  const input = inputs && one(inputs.map(({ value }) => value));
  const output = outputs && one(outputs.map(({ value }) => value));

  const hasEnded = req.responseHeaders?.['grpc-status'] !== undefined || (response ?? []).some((e) => e.flag & 0x80);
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
      ...liveFields(req, method, outputs ?? [], hasEnded),
    },
  ];
}
