import { readFileSync } from 'node:fs';
import { Code, ConnectError, type ConnectRouter } from '@connectrpc/connect';
import { buildRegistry } from '../lib/schema.ts';

const { registry } = buildRegistry([{ name: 'demo.proto', text: readFileSync(new URL('demo.proto', import.meta.url), 'utf8') }]);

export const UserService = registry.getService('demo.v1.UserService')!;

const user = (id: number) => ({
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

const notFound = (id: number) =>
  new ConnectError(`no user with id ${id}`, Code.NotFound, undefined, [
    { desc: registry.getMessage('demo.v1.GetUserRequest')!, value: { id } },
  ]);

export const routes = (router: ConnectRouter) =>
  router.service(UserService, {
    getUser(req: { id: number }) {
      if (req.id === 0) throw notFound(req.id);
      return user(req.id);
    },
    async *listUsers(req: { limit: number }) {
      for (let id = 1; id <= req.limit; id++) yield user(id);
      if (req.limit > 2) throw new ConnectError('page limit is 2', Code.ResourceExhausted);
    },
  } as never);
