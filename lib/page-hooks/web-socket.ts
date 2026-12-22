import type { Frame } from '../call.ts';
import { isTrpcSocketFrame } from '../trpc-socket-frame.ts';
import type { NextId, Post } from './post.ts';

const HELD_FRAME_LIMIT = 20;

function watchSocket(socket: WebSocket, post: Post, nextId: NextId) {
  const began = performance.now();
  const startedAt = new Date().toISOString();
  const held: Frame[] = [];
  let id: string | undefined;

  const identify = () => {
    id = nextId();
    post({ type: 'socket', id, url: socket.url, startedAt });
    for (const frame of held.splice(0)) post({ type: 'frame', id, ...frame });
  };

  const record = (direction: Frame['direction'], data: unknown) => {
    if (typeof data !== 'string') return;
    const frame = { direction, text: data, at: performance.now() - began };
    if (id) return post({ type: 'frame', id, ...frame });
    held.push(frame);
    if (isTrpcSocketFrame(direction, data)) return identify();
    held.splice(0, Math.max(0, held.length - HELD_FRAME_LIMIT));
  };

  const send = socket.send.bind(socket);
  socket.send = (data) => {
    send(data);
    record('send', data);
  };
  socket.addEventListener('message', (event) => record('receive', event.data));
  socket.addEventListener('close', (event) => {
    held.length = 0;
    if (!id) return;
    post({ type: 'end', id, at: performance.now() - began, ...(!event.wasClean && { error: `closed with code ${event.code}` }) });
  });
}

export function hookWebSocket(post: Post, nextId: NextId) {
  const Original = window.WebSocket;
  if (!Original) return;
  const Hooked = class WebSocket extends Original {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      watchSocket(this, post, nextId);
    }
  };
  Object.defineProperty(window, 'WebSocket', { value: Hooked, writable: true, configurable: true });
}
