import { initTRPC, tracked, TRPCError } from '@trpc/server';
import { octetInputParser } from '@trpc/server/http';
import superjson from 'superjson';

const STREAMED_REPORT_DELAY_MS = 600;
const MAX_TEXT_LENGTH = 280;
const TICK_INTERVAL_MS = 400;
const MAX_TICKS = 20;

const t = initTRPC.create({ transformer: superjson, isDev: false });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const badRequest = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const fieldOf = (value: unknown, key: string) => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined);

function parseUserId(value: unknown) {
  const id = fieldOf(value, 'id');
  if (typeof id !== 'number' || !Number.isInteger(id)) throw badRequest('id must be an integer');
  return { id };
}

function shortTextOf(value: unknown, key: string) {
  const text = fieldOf(value, key);
  if (typeof text !== 'string' || text.length > MAX_TEXT_LENGTH) throw badRequest(`${key} must be a string of at most ${MAX_TEXT_LENGTH} characters`);
  return text;
}

const parsePost = (value: unknown) => ({ channelId: shortTextOf(value, 'channelId'), text: shortTextOf(value, 'text') });
const parseLogin = (value: unknown) => ({ email: shortTextOf(value, 'email'), password: shortTextOf(value, 'password') });

const members = [
  { id: 1, name: 'Ada Lovelace', role: 'owner', joinedAt: new Date('2025-03-02T09:00:00Z'), session: { accessToken: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl' } },
  { id: 2, name: 'Grace Hopper', role: 'admin', joinedAt: new Date('2025-06-18T14:30:00Z') },
];

const landingProcedures = {
  health: t.procedure.query(() => 'ok'),
  user: t.router({
    byId: t.procedure.input(parseUserId).query(({ input }) => {
      const member = members.find((candidate) => candidate.id === input.id);
      if (!member) throw new TRPCError({ code: 'NOT_FOUND', message: `No user with id ${input.id}` });
      return member;
    }),
  }),
  team: t.router({
    list: t.procedure.query(() => ({ team: 'Platform', plan: { tier: 'pro', seats: 12 }, members, tags: new Set(['infra', 'oncall']) })),
    report: t.procedure.query(async () => {
      await wait(STREAMED_REPORT_DELAY_MS);
      return { generatedAt: new Date(), p95Ms: 182, errors: new Map([['NOT_FOUND', 3], ['TIMEOUT', 1]]) };
    }),
  }),
  auth: t.router({
    login: t.procedure.input(parseLogin).mutation(() => {
      throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid email address or password' });
    }),
  }),
  post: t.router({
    add: t.procedure.input(parsePost).mutation(({ input }) => ({ id: crypto.randomUUID(), ...input, createdAt: new Date() })),
  }),
};

const uploadRouter = t.router({
  form: t.procedure
    .input((value) => {
      if (!(value instanceof FormData)) throw badRequest('Expected FormData');
      return value;
    })
    .mutation(({ input }) => ({
      received: Object.fromEntries([...input].map(([key, value]) => [key, typeof value === 'string' ? value : `${value.name}, ${value.size} bytes`])),
    })),
  bytes: t.procedure.input(octetInputParser).mutation(async ({ input }) => ({ size: (await new Response(input).arrayBuffer()).byteLength })),
});

function parseTickCount(value: unknown) {
  const count = fieldOf(value, 'count');
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > MAX_TICKS) throw badRequest(`count must be an integer from 1 to ${MAX_TICKS}`);
  return { count };
}

const clockRouter = t.router({
  ticks: t.procedure.input(parseTickCount).subscription(async function* ({ input, signal }) {
    for (let n = 1; n <= input.count && !signal?.aborted; n++) {
      await wait(TICK_INTERVAL_MS);
      yield { n, at: new Date() };
    }
  }),
  feed: t.procedure.subscription(async function* () {
    for (const id of ['msg-1', 'msg-2', 'msg-3']) {
      await wait(TICK_INTERVAL_MS);
      yield tracked(id, { channel: 'design-review', text: `Message ${id.slice(4)}` });
    }
  }),
  failing: t.procedure.subscription(async function* () {
    yield { step: 1 };
    await wait(TICK_INTERVAL_MS);
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Not allowed to watch this channel' });
  }),
});

export const landingRouter = t.router(landingProcedures);
export const appRouter = t.router({ ...landingProcedures, upload: uploadRouter, clock: clockRouter });

export type LandingRouter = typeof landingRouter;
export type AppRouter = typeof appRouter;
