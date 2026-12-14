import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';

const t = initTRPC.create({ transformer: superjson, isDev: false });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const members = [
  { id: 1, name: 'Ada Lovelace', role: 'owner', joinedAt: new Date('2025-03-02T09:00:00Z'), session: { accessToken: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl' } },
  { id: 2, name: 'Grace Hopper', role: 'admin', joinedAt: new Date('2025-06-18T14:30:00Z') },
];

export const appRouter = t.router({
  health: t.procedure.query(() => 'ok'),
  user: t.router({
    byId: t.procedure
      .input((v) => v as { id: number })
      .query(({ input }) => {
        const user = members.find((m) => m.id === input.id);
        if (!user) throw new TRPCError({ code: 'NOT_FOUND', message: `No user with id ${input.id}` });
        return user;
      }),
  }),
  team: t.router({
    list: t.procedure.query(() => ({ team: 'Platform', plan: { tier: 'pro', seats: 12 }, members, tags: new Set(['infra', 'oncall']) })),
    report: t.procedure.query(async () => {
      await wait(400);
      return { generatedAt: new Date(), p95Ms: 182, errors: new Map([['NOT_FOUND', 3], ['TIMEOUT', 1]]) };
    }),
  }),
  auth: t.router({
    login: t.procedure
      .input((v) => v as { email: string; password: string })
      .mutation(() => {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid email address or password' });
      }),
  }),
  post: t.router({
    add: t.procedure
      .input((v) => v as { channelId: string; text: string })
      .mutation(({ input }) => ({ id: crypto.randomUUID(), ...input, createdAt: new Date() })),
  }),
});

export type AppRouter = typeof appRouter;
