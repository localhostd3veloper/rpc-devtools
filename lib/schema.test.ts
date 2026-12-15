import assert from 'node:assert/strict';
import test from 'node:test';
import { create, toBinary } from '@bufbuild/protobuf';
import { FileDescriptorSetSchema } from '@bufbuild/protobuf/wkt';
import { buildRegistry, methodOf, typedMessage } from './schema.ts';

const SHOP = `
syntax = "proto3";
package shop.v1;
import "google/protobuf/timestamp.proto";

enum State { STATE_UNSPECIFIED = 0; STATE_OPEN = 1; STATE_SHIPPED = 2; }

message Order {
  message Line { string sku = 1; int32 quantity = 2; }
  int64 id = 1;
  State state = 2;
  repeated Line lines = 3;
  map<string, string> labels = 4;
  google.protobuf.Timestamp created_at = 5;
  oneof payment { string card = 6; string invoice = 7; }
  optional int32 discount = 8;
}

message GetOrderRequest { int64 id = 1; }

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
}
`;

const bytes = (...b: number[]) => Uint8Array.from(b);
const str = (field: number, s: string) => [(field << 3) | 2, s.length, ...Buffer.from(s)];
const sub = (field: number, inner: number[]) => [(field << 3) | 2, inner.length, ...inner];

const order = bytes(
  0x08, 0x2a,
  0x10, 0x02,
  ...sub(3, [...str(1, 'mug'), 0x10, 0x03]),
  ...sub(4, [...str(1, 'gift'), ...str(2, 'yes')]),
  ...sub(5, [0x08, 0x80, 0xa3, 0xc5, 0xa4, 0x06]),
  ...str(7, 'INV-7'),
  0x40, 0x00,
);

test('a .proto file names fields, enums, maps, oneofs and well-known types', () => {
  const { registry, services } = buildRegistry([{ name: 'shop.proto', text: SHOP }]);
  assert.deepEqual(services, { 'shop.proto': ['shop.v1.OrderService'] });
  const method = methodOf(registry, 'shop.v1.OrderService/GetOrder');
  assert.equal(method?.output.typeName, 'shop.v1.Order');
  assert.deepEqual(typedMessage(registry, method!.output, order), {
    id: '42',
    state: 'STATE_SHIPPED',
    lines: [{ sku: 'mug', quantity: 3 }],
    labels: { gift: 'yes' },
    createdAt: '2023-06-20T07:13:04Z',
    invoice: 'INV-7',
    discount: 0,
  });
});

test('files dropped together can import each other', () => {
  const common = 'syntax = "proto3"; package common.v1; message Money { string currency = 1; int64 units = 2; }';
  const api = 'syntax = "proto3"; package api.v1; import "money.proto"; message Price { common.v1.Money total = 1; } service Prices { rpc Get(Price) returns (Price); }';
  const { registry } = buildRegistry([
    { name: 'api.proto', text: api },
    { name: 'money.proto', text: common },
  ]);
  const method = methodOf(registry, 'api.v1.Prices/Get')!;
  assert.deepEqual(typedMessage(registry, method.input, bytes(...sub(1, [...str(1, 'EUR'), 0x10, 0x05]))), { total: { currency: 'EUR', units: '5' } });
});

test('a descriptor set works the same as the .proto it came from', () => {
  const { registry } = buildRegistry([{ name: 'shop.proto', text: SHOP }]);
  const file = registry.getService('shop.v1.OrderService')!.file.proto;
  const set = toBinary(FileDescriptorSetSchema, create(FileDescriptorSetSchema, { file: [file] }));
  const fromSet = buildRegistry([{ name: 'image.binpb', base64: Buffer.from(set).toString('base64') }]);
  assert.deepEqual(fromSet.services, { 'image.binpb': ['shop.v1.OrderService'] });
  const method = methodOf(fromSet.registry, 'shop.v1.OrderService/GetOrder')!;
  assert.equal((typedMessage(fromSet.registry, method.output, order) as { state: string }).state, 'STATE_SHIPPED');
});

test('google.rpc error details are known without any schema', () => {
  const { registry } = buildRegistry([]);
  const badRequest = sub(1, [...str(1, 'email'), ...str(2, 'must contain @')]);
  const any = [...str(1, 'type.googleapis.com/google.rpc.BadRequest'), ...sub(2, badRequest)];
  const status = bytes(0x08, 0x03, ...str(2, 'invalid'), ...sub(3, any));
  assert.deepEqual(typedMessage(registry, registry.getMessage('google.rpc.Status')!, status), {
    code: 3,
    message: 'invalid',
    details: [{ '@type': 'type.googleapis.com/google.rpc.BadRequest', fieldViolations: [{ field: 'email', description: 'must contain @' }] }],
  });
});

test('a missing import is reported by type name', () => {
  const broken = 'syntax = "proto3"; package x; import "other.proto"; message A { other.B b = 1; }';
  assert.throws(() => buildRegistry([{ name: 'a.proto', text: broken }]), /other\.B/);
});
