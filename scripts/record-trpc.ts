import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { initTRPC, TRPCError } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import { createTRPCClient, httpBatchLink, httpLink } from '@trpc/client';
import type { RawRequest } from '../lib/call.ts';

const t = initTRPC.create({ isDev: false });
const appRouter = t.router({
  greet: t.procedure.input((v) => v as { name: string }).query(({ input }) => `hi ${input.name}`),
  user: t.router({
    byId: t.procedure.input((v) => v as number).query(({ input }) => ({ id: input, name: 'Ada' })),
  }),
  ping: t.procedure.query(() => 'pong'),
  fail: t.procedure.query(() => {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'no such thing' });
  }),
  add: t.procedure.input((v) => v as { a: number; b: number }).mutation(({ input }) => input.a + input.b),
});

const server = createHTTPServer({ router: appRouter, basePath: '/api/trpc/' });
server.listen(0);
const url = `http://localhost:${(server.address() as AddressInfo).port}/api/trpc`;

let recorded: RawRequest[] = [];
const recordingFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  recorded.push({
    method: init?.method ?? 'GET',
    url: String(input).replace(/localhost:\d+/, 'localhost:3000'),
    requestBody: typeof init?.body === 'string' ? init.body : undefined,
    responseBody: await res.clone().text(),
  });
  return res;
};

const batch = createTRPCClient<typeof appRouter>({ links: [httpBatchLink({ url, fetch: recordingFetch })] });
const single = createTRPCClient<typeof appRouter>({ links: [httpLink({ url, fetch: recordingFetch })] });

const fixtures: Record<string, RawRequest> = {};
const record = async (name: string, run: () => Promise<unknown>) => {
  recorded = [];
  await run().catch(() => {});
  const [req] = recorded;
  if (!req) throw new Error(`${name}: no request recorded`);
  fixtures[name] = req;
};

await record('batch-3-queries', () =>
  Promise.all([batch.greet.query({ name: 'Ada' }), batch.user.byId.query(7), batch.ping.query()]),
);
await record('batch-with-error', () => Promise.allSettled([batch.greet.query({ name: 'Ada' }), batch.fail.query()]));
await record('batch-mutation', () => batch.add.mutate({ a: 2, b: 3 }));
await record('single-query', () => single.greet.query({ name: 'Ada' }));
await record('single-mutation', () => single.add.mutate({ a: 2, b: 3 }));
await record('single-error', () => single.fail.query());

writeFileSync(new URL('../fixtures/trpc-v11.json', import.meta.url), JSON.stringify(fixtures, null, 2) + '\n');
server.close();
