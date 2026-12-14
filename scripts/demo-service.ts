import { create, createFileRegistry } from '@bufbuild/protobuf';
import {
  FieldDescriptorProto_Label as Label,
  FieldDescriptorProto_Type as Type,
  FileDescriptorProtoSchema,
  MethodOptions_IdempotencyLevel as Idempotency,
} from '@bufbuild/protobuf/wkt';
import { Code, ConnectError, type ConnectRouter } from '@connectrpc/connect';

const field = (name: string, number: number, type: Type, extra: { repeated?: boolean; typeName?: string } = {}) => ({
  name,
  number,
  type,
  jsonName: name,
  label: extra.repeated ? Label.REPEATED : Label.OPTIONAL,
  typeName: extra.typeName,
});

export const registry = createFileRegistry(
  create(FileDescriptorProtoSchema, {
    name: 'demo.proto',
    package: 'demo.v1',
    syntax: 'proto3',
    messageType: [
      { name: 'GetUserRequest', field: [field('id', 1, Type.INT32)] },
      { name: 'ListUsersRequest', field: [field('limit', 1, Type.INT32)] },
      { name: 'Address', field: [field('city', 1, Type.STRING), field('zip', 2, Type.STRING)] },
      {
        name: 'User',
        field: [
          field('id', 1, Type.INT32),
          field('name', 2, Type.STRING),
          field('email', 3, Type.STRING),
          field('tags', 4, Type.STRING, { repeated: true }),
          field('scores', 5, Type.INT32, { repeated: true }),
          field('address', 6, Type.MESSAGE, { typeName: '.demo.v1.Address' }),
          field('balance', 7, Type.DOUBLE),
          field('active', 8, Type.BOOL),
          field('avatar', 9, Type.BYTES),
        ],
      },
    ],
    service: [
      {
        name: 'UserService',
        method: [
          {
            name: 'GetUser',
            inputType: '.demo.v1.GetUserRequest',
            outputType: '.demo.v1.User',
            options: { idempotencyLevel: Idempotency.NO_SIDE_EFFECTS },
          },
          { name: 'ListUsers', inputType: '.demo.v1.ListUsersRequest', outputType: '.demo.v1.User', serverStreaming: true },
        ],
      },
    ],
  }),
  () => undefined,
);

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
