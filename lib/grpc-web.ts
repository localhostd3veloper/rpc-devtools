import type { Call, RawRequest } from './call.ts';
import { envelopesOf, one, rpcPath, showMessage, text } from './envelope.ts';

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

export function decodeGrpcWeb(req: RawRequest): Call[] | null {
  const type = req.responseHeaders?.['content-type'] ?? req.requestHeaders?.['content-type'] ?? '';
  if (!type.startsWith('application/grpc-web')) return null;
  const procedure = rpcPath(req.url);
  if (!procedure) return null;
  const isText = type.startsWith('application/grpc-web-text');
  const json = type.includes('+json');

  const request = envelopesOf(req.requestBody, { isBase64: isText, json });
  const response = envelopesOf(req.responseBody, { isBase64: isText || req.responseEncoding === 'base64', json });
  const messages = (envelopes: typeof response) =>
    envelopes && one(envelopes.filter((e) => !(e.flag & 0x80)).map((e) => showMessage(e.payload, json)));

  const trailers = { ...req.responseHeaders, ...Object.assign({}, ...(response ?? []).filter((e) => e.flag & 0x80).map((e) => trailersOf(e.payload))) };
  const status = trailers['grpc-status'] === undefined ? 0 : Number(trailers['grpc-status']);

  return [
    {
      protocol: 'grpc-web',
      procedure,
      ...(!json && { inferred: true }),
      input: messages(request),
      output: messages(response),
      error:
        status === 0
          ? undefined
          : { code: GRPC_STATUS[status] ?? String(status), message: decodeURIComponent(trailers['grpc-message'] ?? '') },
    },
  ];
}
