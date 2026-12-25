import type { DescMessage, Registry } from '@bufbuild/protobuf';
import type { Call, RawRequest } from './call.ts';
import { base64, envelopesOf, latin1, messageReader, one, parseJson, readAny, rpcPath, text, utf8 } from './envelope.ts';
import { streamFields } from './rpc-stream.ts';
import { methodOf } from './schema.ts';

type ErrorBody = { code?: string; message?: string; details?: { type?: string; value?: string; debug?: unknown }[] };

const errorOf = (body: unknown, registry?: Registry): Call['error'] => {
  const e = body as ErrorBody | undefined;
  if (!e || typeof e.code !== 'string') return undefined;
  return {
    code: e.code.toUpperCase(),
    message: e.message ?? '',
    ...(e.details?.length && {
      details: e.details.map((d) => ({ type: d.type, value: readAny(registry, d.type ?? '', base64(d.value ?? '') ?? new Uint8Array()), ...(d.debug !== undefined && { debug: d.debug }) })),
    }),
  };
};

type Reader = ReturnType<typeof messageReader>;

const bareMessage = (reader: Reader, desc: DescMessage | undefined, body: string | undefined, json: boolean, isBase64 = false) => {
  if (!body) return json ? undefined : {};
  if (json) return parseJson(body);
  const bytes = isBase64 ? base64(body) : (latin1(body) ?? utf8(body));
  return bytes ? reader.read(bytes, desc) : undefined;
};

export function decodeConnect(req: RawRequest, registry?: Registry): Call[] | null {
  const url = new URL(req.url);
  const requestType = req.requestHeaders?.['content-type'] ?? '';
  const responseType = req.responseHeaders?.['content-type'] ?? '';
  const get = req.method === 'GET' && url.searchParams.get('connect') === 'v1';
  const streaming = requestType.startsWith('application/connect+');
  const unary = req.requestHeaders?.['connect-protocol-version'] !== undefined && /^application\/(json|proto)/.test(requestType);
  if (!get && !streaming && !unary) return null;
  const procedure = rpcPath(req.url);
  if (!procedure) return null;
  const responseBase64 = req.responseEncoding === 'base64';
  const method = methodOf(registry, procedure);

  if (streaming) {
    const json = requestType.includes('json');
    const request = envelopesOf(req.requestBody, { isBase64: false, json });
    const response = envelopesOf(req.responseBody, { isBase64: responseBase64, json, partial: req.streaming !== undefined });
    const end = response?.find((e) => e.flag & 0x02);
    const reader = messageReader(json, registry);
    const input = request && one(request.map((e) => reader.read(e.payload, method?.input)));
    const messages = response?.filter((e) => !(e.flag & 0x02)).map((e) => ({ value: reader.read(e.payload, method?.output), end: e.end }));
    const output = messages && one(messages.map(({ value }) => value));
    return [
      {
        protocol: 'connect',
        procedure,
        ...(reader.inferred && { inferred: true }),
        input,
        output,
        error: end && errorOf((parseJson(text(end.payload)) as { error?: unknown } | undefined)?.error, registry),
        ...(req.streaming && streamFields(req, messages ?? [], end !== undefined)),
      },
    ];
  }

  const failed = req.status !== undefined && req.status !== 200;
  const json = get ? url.searchParams.get('encoding') === 'json' : requestType.includes('json');
  const reader = messageReader(json, registry);
  const input = get
    ? bareMessage(reader, method?.input, url.searchParams.get('message') ?? '', url.searchParams.get('encoding') === 'json', url.searchParams.get('base64') === '1')
    : bareMessage(reader, method?.input, req.requestBody, requestType.includes('json'));
  const output = failed ? undefined : bareMessage(reader, method?.output, req.responseBody, responseType.includes('json'), responseBase64);
  return [
    {
      protocol: 'connect',
      procedure,
      ...(reader.inferred && { inferred: true }),
      input,
      output,
      error: failed ? (errorOf(parseJson(req.responseBody), registry) ?? { code: `HTTP_${req.status}`, message: '' }) : undefined,
    },
  ];
}
