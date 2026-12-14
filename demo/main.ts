import { createClient, type Transport } from '@connectrpc/connect';
import { createConnectTransport, createGrpcWebTransport } from '@connectrpc/connect-web';
import { createTRPCClient, httpBatchLink, httpBatchStreamLink, httpLink } from '@trpc/client';
import superjson from 'superjson';
import { UserService } from './connect-service.ts';
import type { AppRouter } from './trpc-router.ts';

const url = `${location.origin}/api/trpc`;
const batch = createTRPCClient<AppRouter>({ links: [httpBatchLink({ url, transformer: superjson })] });
const stream = createTRPCClient<AppRouter>({ links: [httpBatchStreamLink({ url, transformer: superjson })] });
const single = createTRPCClient<AppRouter>({ links: [httpLink({ url, transformer: superjson })] });

type Users = {
  getUser(r: { id: number }): Promise<unknown>;
  listUsers(r: { limit: number }): AsyncIterable<unknown>;
};
const users = (transport: Transport) => createClient(UserService, transport) as unknown as Users;
const baseUrl = location.origin;
const connectJson = users(createConnectTransport({ baseUrl }));
const connectBinary = users(createConnectTransport({ baseUrl, useBinaryFormat: true }));
const connectGet = users(createConnectTransport({ baseUrl, useHttpGet: true }));
const grpcWebBinary = users(createGrpcWebTransport({ baseUrl }));
const grpcWebJson = users(createGrpcWebTransport({ baseUrl, useBinaryFormat: false }));

const drain = async (items: AsyncIterable<unknown>) => {
  for await (const _ of items);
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
      ['NOT_FOUND with details', () => connectJson.getUser({ id: 0 })],
    ],
  ],
  [
    'gRPC-web',
    [
      ['Unary, binary', () => grpcWebBinary.getUser({ id: 7 })],
      ['Unary, JSON', () => grpcWebJson.getUser({ id: 7 })],
      ['Server stream', () => drain(grpcWebBinary.listUsers({ limit: 2 }))],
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
