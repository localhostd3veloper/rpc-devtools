import { formatSse } from '../sse.ts';
import type { NextId, Post } from './post.ts';

const TRPC_EVENTS = ['connected', 'message', 'ping', 'serialized-error', 'return', 'restore-id'];
const EVENT_STREAM_HEADERS = { request: { accept: 'text/event-stream' }, response: { 'content-type': 'text/event-stream' } };

function isTrpcConnected(event: MessageEvent) {
  try {
    const client: unknown = JSON.parse(String(event.data));
    return typeof client === 'object' && client !== null && !Array.isArray(client);
  } catch {
    return false;
  }
}

function watchEventSource(source: EventSource, post: Post, nextId: NextId) {
  let id: string | undefined;
  let began = 0;
  let lastEventId = '';

  const end = (error?: string) => {
    if (!id) return;
    post({ type: 'end', id, at: performance.now() - began, ...(error && { error }) });
    id = undefined;
  };

  const start = () => {
    end();
    id = nextId();
    began = performance.now();
    lastEventId = '';
    const { request, response } = EVENT_STREAM_HEADERS;
    post({ type: 'start', id, method: 'GET', url: source.url, requestHeaders: request, status: 200, responseHeaders: response, startedAt: new Date().toISOString() });
  };

  const receive = (event: Event) => {
    if (!(event instanceof MessageEvent)) return;
    if (event.type === 'connected' && isTrpcConnected(event)) start();
    if (!id) return;
    const changedId = event.lastEventId === lastEventId ? undefined : event.lastEventId;
    lastEventId = event.lastEventId;
    post({ type: 'chunk', id, text: formatSse(event.type, String(event.data), changedId), at: performance.now() - began });
  };

  for (const name of TRPC_EVENTS) source.addEventListener(name, receive);
  source.addEventListener('error', () => end(source.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting'));
  const close = source.close.bind(source);
  source.close = () => {
    close();
    end();
  };
}

export function hookEventSource(post: Post, nextId: NextId) {
  const Original = window.EventSource;
  if (!Original) return;
  const Hooked = class EventSource extends Original {
    constructor(url: string | URL, init?: EventSourceInit) {
      super(url, init);
      watchEventSource(this, post, nextId);
    }
  };
  Object.defineProperty(window, 'EventSource', { value: Hooked, writable: true, configurable: true });
}
