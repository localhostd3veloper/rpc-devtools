import { Code, ConnectError, type ConnectRouter } from '@connectrpc/connect';
import { GetUserRequestSchema, UserService } from './demo_pb.ts';

const MISSING_USER_ID = 0;
const PAGE_LIMIT = 2;
const MAX_STREAMED_USERS = PAGE_LIMIT + 1;
const STREAMED_USER_GAP_MS = 400;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const userFor = (id: number) => ({
  id,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  tags: ['admin', 'math'],
  scores: [3, 1, 4],
  address: { city: 'London', zip: 'W1' },
  balance: 12.5,
  active: true,
  avatar: new Uint8Array([0xff, 0xd8, 0xff]),
});

const userNotFound = (id: number) =>
  new ConnectError(`no user with id ${id}`, Code.NotFound, undefined, [{ desc: GetUserRequestSchema, value: { id } }]);

export function registerUserService(router: ConnectRouter) {
  router.service(UserService, {
    getUser({ id }) {
      if (id === MISSING_USER_ID) throw userNotFound(id);
      return userFor(id);
    },
    async *listUsers({ limit }) {
      for (let id = 1; id <= Math.min(limit, MAX_STREAMED_USERS); id++) {
        if (id > 1) await wait(STREAMED_USER_GAP_MS);
        yield userFor(id);
      }
      if (limit > PAGE_LIMIT) throw new ConnectError(`page limit is ${PAGE_LIMIT}`, Code.ResourceExhausted);
    },
  });
}
