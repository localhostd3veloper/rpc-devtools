/// <reference types="vite/client" />
import { createClient, type Transport } from '@connectrpc/connect';
import { createConnectTransport, createGrpcWebTransport } from '@connectrpc/connect-web';
import { createTRPCClient, createWSClient, httpBatchLink, httpBatchStreamLink, httpLink, httpSubscriptionLink, wsLink } from '@trpc/client';
import superjson from 'superjson';
import { buildRegistry } from '../lib/schema.ts';
import demoProto from './demo.proto?raw';
import { DEMO_RPC_BASE, DEMO_TRPC_ENDPOINT, DEMO_TRPC_SOCKET } from '../site/lib/demo-rpc/paths.ts';
import type { AppRouter } from '../site/lib/demo-rpc/trpc-router.ts';

const UserService = buildRegistry([{ name: 'demo.proto', text: demoProto }]).registry.getService('demo.v1.UserService')!;
const url = `${location.origin}${DEMO_TRPC_ENDPOINT}`;
const batch = createTRPCClient<AppRouter>({ links: [httpBatchLink({ url, transformer: superjson })] });
const stream = createTRPCClient<AppRouter>({ links: [httpBatchStreamLink({ url, transformer: superjson })] });
const single = createTRPCClient<AppRouter>({ links: [httpLink({ url, transformer: superjson })] });
const sse = createTRPCClient<AppRouter>({ links: [httpSubscriptionLink({ url, transformer: superjson })] });

let socket: ReturnType<typeof createTRPCClient<AppRouter>> | undefined;
const overSocket = () => {
  socket ??= createTRPCClient<AppRouter>({
    links: [wsLink({ client: createWSClient({ url: `${location.origin.replace(/^http/, 'ws')}${DEMO_TRPC_SOCKET}` }), transformer: superjson })],
  });
  return socket;
};

type Done = { onComplete: () => void; onError: (error: unknown) => void };
const until = (start: (done: Done) => unknown) => new Promise<void>((resolve, reject) => void start({ onComplete: resolve, onError: reject }));

const stopAfterTwo = () =>
  until((done) => {
    let seen = 0;
    const subscription = overSocket().clock.ticks.subscribe(
      { count: 20 },
      {
        onData: () => {
          seen += 1;
          if (seen < 2) return;
          subscription.unsubscribe();
          done.onComplete();
        },
        onError: done.onError,
      },
    );
  });

type Users = {
  getUser(r: { id: number }): Promise<unknown>;
  listUsers(r: { limit: number }, options?: { signal: AbortSignal }): AsyncIterable<unknown>;
};
const users = (transport: Transport) => createClient(UserService, transport) as unknown as Users;
const baseUrl = `${location.origin}${DEMO_RPC_BASE}`;
const connectJson = users(createConnectTransport({ baseUrl }));
const connectBinary = users(createConnectTransport({ baseUrl, useBinaryFormat: true }));
const connectGet = users(createConnectTransport({ baseUrl, useHttpGet: true }));
const grpcWebBinary = users(createGrpcWebTransport({ baseUrl }));
const grpcWebJson = users(createGrpcWebTransport({ baseUrl, useBinaryFormat: false }));

const reportForm = () => {
  const form = new FormData();
  form.append('title', 'Quarterly report');
  form.append('file', new File(['name,total\nada,3\n'], 'report.csv', { type: 'text/csv' }));
  return form;
};

const drain = async (items: AsyncIterable<unknown>) => {
  for await (const _ of items);
};

const stopAfterFirst = async (client: Users) => {
  const controller = new AbortController();
  try {
    for await (const _ of client.listUsers({ limit: 2 }, { signal: controller.signal })) controller.abort();
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  }
};

const groups: [string, [string, () => Promise<unknown>][]][] = [
  [
    'tRPC',
    [
      ['Batch of three queries', () => Promise.all([batch.health.query(), batch.user.byId.query({ id: 1 }), batch.team.list.query()])],
      ['Streamed batch (httpBatchStreamLink)', () => Promise.all([stream.team.report.query(), stream.user.byId.query({ id: 2 })])],
      ['Single query (httpLink)', () => single.user.byId.query({ id: 2 })],
      ['Mutation', () => single.post.add.mutate({ channelId: 'design-review', text: 'Batches split into rows now' })],
      ['NOT_FOUND in a batch', () => Promise.allSettled([batch.user.byId.query({ id: 1 }), batch.user.byId.query({ id: 404 })])],
      ['Login that fails (password masked)', () => single.auth.login.mutate({ email: 'ada@example.com', password: 'correct-horse-battery' })],
      ['FormData upload', () => single.upload.form.mutate(reportForm())],
      ['Binary upload (octet-stream)', () => single.upload.bytes.mutate(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]))],
    ],
  ],
  [
    'tRPC subscriptions (turn on Live)',
    [
      ['Over SSE (httpSubscriptionLink)', () => until((done) => sse.clock.ticks.subscribe({ count: 5 }, done))],
      ['Tracked events over SSE', () => until((done) => sse.clock.feed.subscribe(undefined, done))],
      ['SSE subscription that fails', () => until((done) => sse.clock.failing.subscribe(undefined, done))],
      ['Query and mutation over WebSocket (wsLink)', () => Promise.all([overSocket().user.byId.query({ id: 1 }), overSocket().post.add.mutate({ channelId: 'design-review', text: 'Sent over a socket' })])],
      ['Over WebSocket', () => until((done) => overSocket().clock.ticks.subscribe({ count: 5 }, done))],
      ['WebSocket, unsubscribed early', stopAfterTwo],
    ],
  ],
  [
    'Connect',
    [
      ['Unary, JSON', () => connectJson.getUser({ id: 7 })],
      ['Unary, binary', () => connectBinary.getUser({ id: 7 })],
      ['Unary, GET', () => connectGet.getUser({ id: 7 })],
      ['Server stream', () => drain(connectJson.listUsers({ limit: 2 }))],
      ['Stream that ends in an error', () => drain(connectBinary.listUsers({ limit: 3 }))],
      ['Server stream, stopped early', () => stopAfterFirst(connectBinary)],
      ['NOT_FOUND with details', () => connectJson.getUser({ id: 0 })],
    ],
  ],
  [
    'gRPC-web',
    [
      ['Unary, binary', () => grpcWebBinary.getUser({ id: 7 })],
      ['Unary, JSON', () => grpcWebJson.getUser({ id: 7 })],
      ['Server stream', () => drain(grpcWebBinary.listUsers({ limit: 2 }))],
      ['Server stream, stopped early', () => stopAfterFirst(grpcWebBinary)],
      ['NOT_FOUND', () => grpcWebBinary.getUser({ id: 0 })],
    ],
  ],
];

const log = document.getElementById('log')!;
const run = async (label: string, send: () => Promise<unknown>) => {
  try {
    await send();
    log.textContent = `${label}: done\n${log.textContent}`;
  } catch (error) {
    log.textContent = `${label}: ${error instanceof Error ? error.message : String(error)}\n${log.textContent}`;
  }
};

const container = document.getElementById('groups')!;
for (const [title, requests] of groups) {
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = title;
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  for (const [label, send] of requests) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => run(`${title} ${label}`, send);
    buttons.append(button);
  }
  section.append(heading, buttons);
  container.append(section);
}

document.getElementById('all')!.onclick = async () => {
  for (const [title, requests] of groups) for (const [label, send] of requests) await run(`${title} ${label}`, send);
};
