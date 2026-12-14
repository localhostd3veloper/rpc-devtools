import type { Call, RawRequest } from './call.ts';
import { base64, envelopesOf, latin1, one, parseJson, rpcPath, showMessage, text, utf8 } from './envelope.ts';

type ErrorBody = { code?: string; message?: string; details?: { type?: string; value?: string; debug?: unknown }[] };

const errorOf = (body: unknown): Call['error'] => {
  const e = body as ErrorBody | undefined;
  if (!e || typeof e.code !== 'string') return undefined;
  return {
    code: e.code.toUpperCase(),
    message: e.message ?? '',
    ...(e.details?.length && {
      details: e.details.map((d) => ({ type: d.type, value: showMessage(base64(d.value ?? '') ?? new Uint8Array(), false), ...(d.debug !== undefined && { debug: d.debug }) })),
    }),
  };
};

const bareMessage = (body: string | undefined, json: boolean, isBase64 = false) => {
  if (!body) return json ? undefined : {};
  if (json) return parseJson(body);
  const bytes = isBase64 ? base64(body) : (latin1(body) ?? utf8(body));
  return bytes ? showMessage(bytes, false) : undefined;
};

export function decodeConnect(req: RawRequest): Call[] | null {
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

  if (streaming) {
    const json = requestType.includes('json');
    const request = envelopesOf(req.requestBody, { isBase64: false, json });
    const response = envelopesOf(req.responseBody, { isBase64: responseBase64, json });
    const end = response?.find((e) => e.flag & 0x02);
    return [
      {
        protocol: 'connect',
        procedure,
        ...(!json && { inferred: true }),
        input: request && one(request.map((e) => showMessage(e.payload, json))),
        output: response && one(response.filter((e) => !(e.flag & 0x02)).map((e) => showMessage(e.payload, json))),
        error: end && errorOf((parseJson(text(end.payload)) as { error?: unknown } | undefined)?.error),
      },
    ];
  }

  const failed = req.status !== undefined && req.status !== 200;
  const json = get ? url.searchParams.get('encoding') === 'json' : requestType.includes('json');
  const input = get
    ? bareMessage(url.searchParams.get('message') ?? '', url.searchParams.get('encoding') === 'json', url.searchParams.get('base64') === '1')
    : bareMessage(req.requestBody, requestType.includes('json'));
  return [
    {
      protocol: 'connect',
      procedure,
      ...(!json && { inferred: true }),
      input,
      output: failed ? undefined : bareMessage(req.responseBody, responseType.includes('json'), responseBase64),
      error: failed ? (errorOf(parseJson(req.responseBody)) ?? { code: `HTTP_${req.status}`, message: '' }) : undefined,
    },
  ];
}
