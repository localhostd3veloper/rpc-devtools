import { fromLatin1 } from '../bytes.ts';
import { isStreamRequest, rpcStreamFormat } from '../live.ts';
import type { NextId, Post } from './post.ts';

const headersOf = (headers: HeadersInit | undefined) => Object.fromEntries(new Headers(headers));

function describe(input: RequestInfo | URL, init: RequestInit | undefined) {
  if (input instanceof Request) {
    return { url: input.url, method: (init?.method ?? input.method).toUpperCase(), headers: headersOf(init?.headers ?? input.headers) };
  }
  return { url: new URL(String(input), location.href).href, method: (init?.method ?? 'GET').toUpperCase(), headers: headersOf(init?.headers) };
}

function textReader() {
  const decoder = new TextDecoder();
  return (bytes: Uint8Array) => decoder.decode(bytes, { stream: true });
}

function bodyText(body: BodyInit | null | undefined) {
  if (typeof body === 'string') return body;
  if (body instanceof ArrayBuffer) return fromLatin1(new Uint8Array(body));
  if (ArrayBuffer.isView(body)) return fromLatin1(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
  return undefined;
}

type Capture = { id: string; began: number; read: (bytes: Uint8Array) => string; signal: AbortSignal | null | undefined };

async function stream(post: Post, response: Response, { id, began, read: readText, signal }: Capture) {
  const reader = response.clone().body?.getReader();
  try {
    for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
      post({ type: 'chunk', id, text: readText(read.value), at: performance.now() - began });
    }
    post({ type: 'end', id, at: performance.now() - began });
  } catch (error) {
    post({ type: 'end', id, at: performance.now() - began, error: String(error), stopped: signal?.aborted ?? false });
  }
}

export function hookFetch(post: Post, nextId: NextId) {
  const original = window.fetch;
  window.fetch = function fetch(this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    const pending = original.call(this, input, init);
    let request: ReturnType<typeof describe>;
    try {
      request = describe(input, init);
    } catch {
      return pending;
    }
    const isRpc = rpcStreamFormat(request.headers) !== undefined;
    if (!isRpc && !isStreamRequest(request.headers)) return pending;
    const id = nextId();
    const began = performance.now();
    const startedAt = new Date().toISOString();
    const requestBody = bodyText(init?.body);
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    pending.then(
      (response) => {
        post({ type: 'start', id, method: request.method, url: request.url, requestHeaders: request.headers, requestBody, status: response.status, responseHeaders: headersOf(response.headers), startedAt });
        void stream(post, response, { id, began, read: isRpc ? fromLatin1 : textReader(), signal });
      },
      () => undefined,
    );
    return pending;
  };
}
