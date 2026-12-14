import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { initTRPC, TRPCError } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import { createTRPCClient, httpBatchLink, httpBatchStreamLink, httpLink } from '@trpc/client';
import superjson from 'superjson';
import type { RawRequest } from '../lib/call.ts';

async function record(file: string, transformer?: typeof superjson) {
  const t = initTRPC.create({ isDev: false, ...(transformer && { transformer }) });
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
    event: t.procedure.query(() => ({ at: new Date('2026-12-15T10:00:00.000Z'), note: undefined, tags: new Set(['a']) })),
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

  const links = (link: typeof httpLink | typeof httpBatchLink | typeof httpBatchStreamLink) => [
    link({ url, fetch: recordingFetch, transformer } as never),
  ];
  const batch = createTRPCClient<typeof appRouter>({ links: links(httpBatchLink) });
  const single = createTRPCClient<typeof appRouter>({ links: links(httpLink) });
  const stream = createTRPCClient<typeof appRouter>({ links: links(httpBatchStreamLink) });

  const fixtures: Record<string, RawRequest> = {};
  const run = async (name: string, call: () => Promise<unknown>) => {
    recorded = [];
    await call().catch(() => {});
    const [req] = recorded;
    if (!req) throw new Error(`${name}: no request recorded`);
    fixtures[name] = req;
  };

  await run('batch-3-queries', () =>
    Promise.all([batch.greet.query({ name: 'Ada' }), batch.user.byId.query(7), batch.ping.query()]),
  );
  await run('batch-with-error', () => Promise.allSettled([batch.greet.query({ name: 'Ada' }), batch.fail.query()]));
  await run('batch-mutation', () => batch.add.mutate({ a: 2, b: 3 }));
  await run('single-query', () => single.greet.query({ name: 'Ada' }));
  await run('single-mutation', () => single.add.mutate({ a: 2, b: 3 }));
  await run('single-error', () => single.fail.query());
  if (transformer) await run('rich-types', () => single.event.query());
  await run('stream-batch', () =>
    Promise.allSettled([stream.greet.query({ name: 'Ada' }), stream.fail.query(), stream.user.byId.query(7)]),
  );
  await run('stream-mutation', () => stream.add.mutate({ a: 2, b: 3 }));
  if (transformer) await run('stream-rich-types', () => Promise.all([stream.event.query(), stream.ping.query()]));

  writeFileSync(new URL(`../fixtures/${file}`, import.meta.url), JSON.stringify(fixtures, null, 2) + '\n');
  server.close();
}

await record('trpc-v11.json');
await record('trpc-v11-superjson.json', superjson);
