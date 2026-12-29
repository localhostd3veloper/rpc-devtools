import { parseByteRange } from '../lib/byte-range.ts';

type Context = { request: Request; env: { ASSETS: { fetch: (request: Request) => Promise<Response> } } };

export async function onRequest({ request, env }: Context) {
  const asset = await env.ASSETS.fetch(request);
  const headers = new Headers(asset.headers);
  headers.set('accept-ranges', 'bytes');

  const rangeHeader = request.headers.get('range');
  if (!rangeHeader || request.method !== 'GET' || asset.status !== 200) return new Response(asset.body, { status: asset.status, headers });

  const video = await asset.arrayBuffer();
  const range = parseByteRange(rangeHeader, video.byteLength);
  if (!range) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${video.byteLength}` } });

  const slice = video.slice(range.start, range.end + 1);
  headers.set('content-range', `bytes ${range.start}-${range.end}/${video.byteLength}`);
  headers.set('content-length', String(slice.byteLength));
  return new Response(slice, { status: 206, headers });
}
