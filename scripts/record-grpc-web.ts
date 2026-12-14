import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { create, createFileRegistry } from '@bufbuild/protobuf';
import {
  FieldDescriptorProto_Label as Label,
  FieldDescriptorProto_Type as Type,
  FileDescriptorProtoSchema,
} from '@bufbuild/protobuf/wkt';
import { Code, ConnectError, createClient, type ConnectRouter } from '@connectrpc/connect';
import { connectNodeAdapter } from '@connectrpc/connect-node';
import { createGrpcWebTransport } from '@connectrpc/connect-web';
import type { RawRequest } from '../lib/call.ts';

const field = (name: string, number: number, type: Type) => ({ name, number, type, label: Label.OPTIONAL, jsonName: name });
const registry = createFileRegistry(
  create(FileDescriptorProtoSchema, {
    name: 'demo.proto',
    package: 'demo.v1',
    syntax: 'proto3',
    messageType: [
      { name: 'GetUserRequest', field: [field('id', 1, Type.INT32)] },
      { name: 'User', field: [field('id', 1, Type.INT32), field('name', 2, Type.STRING)] },
    ],
    service: [
      { name: 'UserService', method: [{ name: 'GetUser', inputType: '.demo.v1.GetUserRequest', outputType: '.demo.v1.User' }] },
    ],
  }),
  () => undefined,
);
const UserService = registry.getService('demo.v1.UserService')!;

const routes = (router: ConnectRouter) =>
  router.service(UserService, {
    getUser(req: { id: number }) {
      if (req.id === 0) throw new ConnectError('no user with id 0', Code.NotFound);
      return { id: req.id, name: 'Ada' };
    },
  } as never);

const server = createServer(connectNodeAdapter({ routes }));
server.listen(0);
const baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

const headersOf = (h: HeadersInit | undefined) =>
  Object.fromEntries([...new Headers(h).entries()].map(([k, v]) => [k.toLowerCase(), v]));
const latin1 = (bytes: Uint8Array) => String.fromCharCode(...bytes);

let recorded: RawRequest | undefined;
const recordingFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  const body = new Uint8Array(await res.clone().arrayBuffer());
  const binary = !(res.headers.get('content-type') ?? '').includes('json');
  recorded = {
    method: init?.method ?? 'GET',
    url: String(input).replace(/localhost:\d+/, 'localhost:3000'),
    requestHeaders: headersOf(init?.headers),
    requestBody: init?.body instanceof Uint8Array ? latin1(init.body) : undefined,
    responseHeaders: headersOf(res.headers),
    responseBody: binary ? Buffer.from(body).toString('base64') : new TextDecoder().decode(body),
    responseEncoding: binary ? 'base64' : undefined,
  };
  return res;
};

const fixtures: Record<string, RawRequest> = {};
const run = async (name: string, useBinaryFormat: boolean, id: number) => {
  const client = createClient(UserService, createGrpcWebTransport({ baseUrl, fetch: recordingFetch, useBinaryFormat }));
  recorded = undefined;
  await (client as unknown as { getUser(r: { id: number }): Promise<unknown> }).getUser({ id }).catch(() => {});
  if (!recorded) throw new Error(`${name}: no request recorded`);
  fixtures[name] = recorded;
};

await run('unary-binary', true, 7);
await run('unary-error', true, 0);
await run('unary-json', false, 7);

const save = (file: string, data: unknown) =>
  writeFileSync(new URL(`../fixtures/${file}`, import.meta.url), JSON.stringify(data, null, 2) + '\n');
save('grpc-web.json', fixtures);

const binary = fixtures['unary-binary']!;
const response = Buffer.from(binary.responseBody, 'base64');
save('grpc-web-text.json', {
  'unary-text': {
    ...binary,
    requestHeaders: { ...binary.requestHeaders, 'content-type': 'application/grpc-web-text' },
    requestBody: Buffer.from(binary.requestBody!, 'latin1').toString('base64'),
    responseHeaders: { ...binary.responseHeaders, 'content-type': 'application/grpc-web-text+proto' },
    responseBody: response.subarray(0, 12).toString('base64') + response.subarray(12).toString('base64'),
    responseEncoding: undefined,
  },
});
server.close();
