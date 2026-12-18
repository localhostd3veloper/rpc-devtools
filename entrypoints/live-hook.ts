import { isStreamRequest, LIVE_TAG, type LiveEvent } from '@/lib/live';

type Hooked = Window & { rpcDevtoolsHooked?: boolean };

const headersOf = (headers: HeadersInit | undefined) => Object.fromEntries(new Headers(headers));

function describe(input: RequestInfo | URL, init: RequestInit | undefined) {
  if (input instanceof Request) {
    return { url: input.url, method: (init?.method ?? input.method).toUpperCase(), headers: headersOf(init?.headers ?? input.headers) };
  }
  return { url: new URL(String(input), location.href).href, method: (init?.method ?? 'GET').toUpperCase(), headers: headersOf(init?.headers) };
}

export default defineUnlistedScript(() => {
  const page = window as Hooked;
  if (page.rpcDevtoolsHooked) return;
  page.rpcDevtoolsHooked = true;

  const original = window.fetch;
  const post = (event: LiveEvent) => window.postMessage({ [LIVE_TAG]: event }, '*');
  let seq = 0;

  async function stream(id: string, response: Response, began: number) {
    const reader = response.clone().body?.getReader();
    const decoder = new TextDecoder();
    try {
      for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
        post({ type: 'chunk', id, text: decoder.decode(read.value, { stream: true }), at: performance.now() - began });
      }
      post({ type: 'end', id, at: performance.now() - began });
    } catch (error) {
      post({ type: 'end', id, at: performance.now() - began, error: String(error) });
    }
  }

  window.fetch = function fetch(this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    const pending = original.call(this, input, init);
    let request: ReturnType<typeof describe>;
    try {
      request = describe(input, init);
    } catch {
      return pending;
    }
    if (!isStreamRequest(request.headers)) return pending;
    const id = `${Date.now().toString(36)}-${seq++}`;
    const began = performance.now();
    const startedAt = new Date().toISOString();
    const requestBody = typeof init?.body === 'string' ? init.body : undefined;
    pending.then(
      (response) => {
        post({ type: 'start', id, method: request.method, url: request.url, requestHeaders: request.headers, requestBody, status: response.status, responseHeaders: headersOf(response.headers), startedAt });
        void stream(id, response, began);
      },
      () => undefined,
    );
    return pending;
  };
});
