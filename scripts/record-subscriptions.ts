import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { initTRPC, tracked, TRPCError } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import { applyWSSHandler } from '@trpc/server/adapters/ws';
import { createTRPCClient, createWSClient, wsLink } from '@trpc/client';
import superjson from 'superjson';
import { WebSocketServer } from 'ws';
import type { Frame, RawRequest } from '../lib/call.ts';

const FIXED_ORIGIN = 'localhost:3000';
const TICK_MS = 20;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildRouter(transformer?: typeof superjson) {
  const t = initTRPC.create({ isDev: false, ...(transformer && { transformer }) });
  return t.router({
    greet: t.procedure.input((v) => v as { name: string }).query(({ input }) => `hi ${input.name}`),
    add: t.procedure.input((v) => v as { a: number; b: number }).mutation(({ input }) => input.a + input.b),
    ticks: t.procedure.input((v) => v as { count: number }).subscription(async function* ({ input }) {
      for (let n = 1; n <= input.count; n++) {
        await wait(TICK_MS);
        yield { n, at: new Date(Date.UTC(2026, 11, 22, 10, 0, n)) };
      }
    }),
    feed: t.procedure.subscription(async function* () {
      for (const id of ['msg-1', 'msg-2']) {
        await wait(TICK_MS);
        yield tracked(id, { text: `message ${id}` });
      }
    }),
    failing: t.procedure.subscription(async function* () {
      yield { step: 1 };
      await wait(TICK_MS);
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Not allowed to watch this channel' });
    }),
    forever: t.procedure.subscription(async function* () {
      for (let n = 1; ; n++) {
        await wait(TICK_MS);
        yield n;
      }
    }),
  });
}

type AppRouter = ReturnType<typeof buildRouter>;

async function recordSse(base: string, path: string, input: unknown, transformer?: typeof superjson): Promise<RawRequest> {
  const serialized = transformer && input !== undefined ? transformer.serialize(input) : input;
  const query = serialized === undefined ? '' : `?input=${encodeURIComponent(JSON.stringify(serialized))}`;
  const url = `${base}/${path}${query}`;
  const response = await fetch(url, { headers: { accept: 'text/event-stream' } });
  return {
    method: 'GET',
    url: url.replace(/localhost:\d+/, FIXED_ORIGIN),
    status: response.status,
    requestHeaders: { accept: 'text/event-stream' },
    responseHeaders: { 'content-type': response.headers.get('content-type') ?? '' },
    responseBody: await response.text(),
  };
}

async function recordSocket(wsUrl: string): Promise<RawRequest> {
  const frames: Frame[] = [];
  const began = performance.now();
  const note = (direction: Frame['direction'], text: unknown) => {
    if (typeof text === 'string') frames.push({ direction, text, at: Math.round(performance.now() - began) });
  };
  const Recording = class extends WebSocket {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      this.addEventListener('message', (event) => note('receive', event.data));
    }
    override send(data: string) {
      super.send(data);
      note('send', data);
    }
  };

  const wsClient = createWSClient({ url: wsUrl, WebSocket: Recording as typeof WebSocket });
  const client = createTRPCClient<AppRouter>({ links: [wsLink({ client: wsClient, transformer: superjson } as never)] });

  await client.greet.query({ name: 'Ada' });
  await client.add.mutate({ a: 2, b: 3 });
  await new Promise<void>((resolve) => {
    client.ticks.subscribe({ count: 3 }, { onComplete: resolve, onError: () => resolve() });
  });
  await new Promise<void>((resolve) => {
    client.failing.subscribe(undefined, { onError: () => resolve() });
  });
  await new Promise<void>((resolve) => {
    let seen = 0;
    const sub = client.forever.subscribe(undefined, {
      onData: () => {
        seen += 1;
        if (seen < 2) return;
        sub.unsubscribe();
        resolve();
      },
    });
  });
  await wait(TICK_MS * 3);
  wsClient.close();
  await wait(TICK_MS);
  return { method: 'GET', url: wsUrl.replace(/localhost:\d+/, FIXED_ORIGIN), status: 101, responseBody: '', frames };
}

const superjsonRouter = buildRouter(superjson);
const plainRouter = buildRouter();

const superjsonServer = createHTTPServer({ router: superjsonRouter, basePath: '/api/trpc/' });
const plainServer = createHTTPServer({ router: plainRouter, basePath: '/api/trpc/' });
superjsonServer.listen(0);
plainServer.listen(0);
const httpBase = (server: typeof plainServer) => `http://localhost:${(server.address() as AddressInfo).port}/api/trpc`;

const wss = new WebSocketServer({ port: 0 });
const wsHandler = applyWSSHandler({ wss, router: superjsonRouter });
const wsUrl = `ws://localhost:${(wss.address() as AddressInfo).port}`;

const fixtures: Record<string, RawRequest> = {
  'sse-superjson': await recordSse(httpBase(superjsonServer), 'ticks', { count: 3 }, superjson),
  'sse-plain': await recordSse(httpBase(plainServer), 'ticks', { count: 2 }),
  'sse-tracked': await recordSse(httpBase(superjsonServer), 'feed', undefined, superjson),
  'sse-error': await recordSse(httpBase(superjsonServer), 'failing', undefined, superjson),
  websocket: await recordSocket(wsUrl),
};

wsHandler.broadcastReconnectNotification();
wss.close();
superjsonServer.close();
plainServer.close();

const file = new URL('../fixtures/trpc-subscriptions.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(fixtures, null, 2)}\n`);
console.log(`Wrote ${Object.keys(fixtures).length} fixtures to fixtures/trpc-subscriptions.json`);
process.exit(0);
