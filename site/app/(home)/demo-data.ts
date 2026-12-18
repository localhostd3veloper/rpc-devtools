export type ValueKind = 'string' | 'number' | 'muted';

export type TreeLine = { depth: number; key: string; value: string; kind: ValueKind };

export type Protocol = 'tRPC' | 'Connect' | 'gRPC-web';

export type DemoCall = {
  scope: string;
  leaf: string;
  status: 'OK' | 'NOT_FOUND';
  protocol: Protocol;
  batch: string;
  time: string;
  meta: string;
  section: 'Output' | 'Error';
  lines: TreeLine[];
};

export const networkRows = [
  {
    name: 'health,user.byId,team.list?batch=1&input=%7B%220%22%3A%7B%22json%22%3Anull%7D%2C%221%22%3A%7B%22json%22%3A%7B%22id%22%3A1%7D%7D%7D',
    status: '200',
    time: '19 ms',
  },
  { name: 'GetUser', status: '200', time: '2 ms' },
  { name: 'GetUser', status: '200', time: '1 ms' },
];

export const rawResponse =
  '[{"result":{"data":{"json":{"status":"ok"}}}},{"result":{"data":{"json":{"id":1,"name":"Ada Lovelace"}}}},{"result":{"data":{"json":{"team":"Platform","plan":{"tier":"pro","seats":12},"members":[{"id":1,"name":"Ada Lovelace","role":"owner","joinedAt":"2025-03-02T09:00:00.000Z"},{"id":2,"name":"Grace Hopper","role":"admin","joinedAt":"2025-06-18T14:30:00.000Z"}]},"meta":{"values":{"members.0.joinedAt":["Date"],"members.1.joinedAt":["Date"]}}}}}]';

export const BATCH_SIZE = 3;

export const INITIAL_CALL_INDEX = 2;

export const demoCalls: DemoCall[] = [
  {
    scope: '',
    leaf: 'health',
    status: 'OK',
    protocol: 'tRPC',
    batch: '1 of 3',
    time: '19 ms',
    meta: 'GET 200 · 19 ms · 1 of 3 in batch',
    section: 'Output',
    lines: [{ depth: 0, key: 'status', value: '"ok"', kind: 'string' }],
  },
  {
    scope: 'user.',
    leaf: 'byId',
    status: 'OK',
    protocol: 'tRPC',
    batch: '2 of 3',
    time: '19 ms',
    meta: 'GET 200 · 19 ms · 2 of 3 in batch',
    section: 'Output',
    lines: [
      { depth: 0, key: 'id', value: '1', kind: 'number' },
      { depth: 0, key: 'name', value: '"Ada Lovelace"', kind: 'string' },
    ],
  },
  {
    scope: 'team.',
    leaf: 'list',
    status: 'OK',
    protocol: 'tRPC',
    batch: '3 of 3',
    time: '19 ms',
    meta: 'GET 200 · 19 ms · 3 of 3 in batch',
    section: 'Output',
    lines: [
      { depth: 0, key: 'team', value: '"Platform"', kind: 'string' },
      { depth: 0, key: 'plan', value: '{…}', kind: 'muted' },
      { depth: 1, key: 'tier', value: '"pro"', kind: 'string' },
      { depth: 1, key: 'seats', value: '12', kind: 'number' },
      { depth: 0, key: 'members', value: 'Array(2)', kind: 'muted' },
      { depth: 1, key: '0', value: '{…}', kind: 'muted' },
      { depth: 2, key: 'id', value: '1', kind: 'number' },
      { depth: 2, key: 'name', value: '"Ada Lovelace"', kind: 'string' },
      { depth: 2, key: 'role', value: '"owner"', kind: 'string' },
      { depth: 2, key: 'joinedAt', value: '"2025-03-02T09:00:00.000Z"', kind: 'string' },
    ],
  },
  {
    scope: 'demo.v1.UserService/',
    leaf: 'GetUser',
    status: 'OK',
    protocol: 'Connect',
    batch: '',
    time: '2 ms',
    meta: 'POST 200 · 2 ms',
    section: 'Output',
    lines: [
      { depth: 0, key: 'id', value: '7', kind: 'number' },
      { depth: 0, key: 'name', value: '"Ada Lovelace"', kind: 'string' },
      { depth: 0, key: 'email', value: '"ada@example.com"', kind: 'string' },
      { depth: 0, key: 'tags', value: 'Array(2)', kind: 'muted' },
      { depth: 1, key: '0', value: '"admin"', kind: 'string' },
      { depth: 1, key: '1', value: '"math"', kind: 'string' },
      { depth: 0, key: 'balance', value: '12.5', kind: 'number' },
      { depth: 0, key: 'active', value: 'true', kind: 'number' },
    ],
  },
  {
    scope: 'demo.v1.UserService/',
    leaf: 'GetUser',
    status: 'NOT_FOUND',
    protocol: 'gRPC-web',
    batch: '',
    time: '1 ms',
    meta: 'POST 200 · 1 ms',
    section: 'Error',
    lines: [
      { depth: 0, key: 'code', value: '"NOT_FOUND"', kind: 'string' },
      { depth: 0, key: 'message', value: '"no user with id 0"', kind: 'string' },
      { depth: 0, key: 'details', value: 'Array(1)', kind: 'muted' },
      { depth: 1, key: 'type', value: '"demo.v1.GetUserRequest"', kind: 'string' },
    ],
  },
];
