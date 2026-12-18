import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createClient, type Transport } from '@connectrpc/connect';
import { connectNodeAdapter } from '@connectrpc/connect-node';
import { createConnectTransport, createGrpcWebTransport } from '@connectrpc/connect-web';
import type { RawRequest } from '../lib/call.ts';
import { UserService } from '../site/lib/demo-rpc/demo_pb.ts';
import { registerUserService } from '../site/lib/demo-rpc/user-service.ts';

const server = createServer(connectNodeAdapter({ routes: registerUserService }));
server.listen(0);
const baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

const headersOf = (h: HeadersInit | undefined) =>
  Object.fromEntries([...new Headers(h).entries()].map(([k, v]) => [k.toLowerCase(), v]));
const isJson = (type: string | null | undefined) => (type ?? '').includes('json');
const bodyText = (body: unknown, json: boolean) =>
  body instanceof Uint8Array ? (json ? new TextDecoder().decode(body) : String.fromCharCode(...body)) : ((body ?? undefined) as string | undefined);

let recorded: RawRequest | undefined;
const recordingFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  const body = new Uint8Array(await res.clone().arrayBuffer());
  const requestHeaders = headersOf(init?.headers);
  const json = isJson(res.headers.get('content-type'));
  recorded = {
    method: init?.method ?? 'GET',
    url: String(input).replace(/localhost:\d+/, 'localhost:3000'),
    status: res.status,
    requestHeaders,
    requestBody: bodyText(init?.body, isJson(requestHeaders['content-type'])),
    responseHeaders: headersOf(res.headers),
    responseBody: json ? new TextDecoder().decode(body) : Buffer.from(body).toString('base64'),
    responseEncoding: json ? undefined : 'base64',
  };
  return res;
};

type DemoClient = {
  getUser(r: { id: number }): Promise<unknown>;
  listUsers(r: { limit: number }): AsyncIterable<unknown>;
};

async function record(transport: Transport, call: (client: DemoClient) => Promise<unknown>) {
  recorded = undefined;
  await call(createClient(UserService, transport) as unknown as DemoClient).catch(() => {});
  const result = recorded as RawRequest | undefined;
  if (!result) throw new Error('no request recorded');
  return result;
}

const drain = async (stream: AsyncIterable<unknown>) => {
  for await (const _ of stream);
};

const grpcWeb = (useBinaryFormat: boolean) => createGrpcWebTransport({ baseUrl, fetch: recordingFetch, useBinaryFormat });
const connect = (useBinaryFormat: boolean, useHttpGet = false) =>
  createConnectTransport({ baseUrl, fetch: recordingFetch, useBinaryFormat, useHttpGet });

const grpcWebFixtures = {
  'unary-binary': await record(grpcWeb(true), (c) => c.getUser({ id: 7 })),
  'unary-error': await record(grpcWeb(true), (c) => c.getUser({ id: 0 })),
  'unary-json': await record(grpcWeb(false), (c) => c.getUser({ id: 7 })),
  'stream-binary': await record(grpcWeb(true), (c) => drain(c.listUsers({ limit: 2 }))),
};

const connectFixtures = {
  'unary-json': await record(connect(false), (c) => c.getUser({ id: 7 })),
  'unary-binary': await record(connect(true), (c) => c.getUser({ id: 7 })),
  'unary-error': await record(connect(false), (c) => c.getUser({ id: 0 })),
  'unary-get': await record(connect(false, true), (c) => c.getUser({ id: 7 })),
  'stream-json': await record(connect(false), (c) => drain(c.listUsers({ limit: 2 }))),
  'stream-binary': await record(connect(true), (c) => drain(c.listUsers({ limit: 2 }))),
  'stream-error': await record(connect(false), (c) => drain(c.listUsers({ limit: 3 }))),
};

const save = (file: string, data: unknown) =>
  writeFileSync(new URL(`../fixtures/${file}`, import.meta.url), JSON.stringify(data, null, 2) + '\n');
save('grpc-web.json', grpcWebFixtures);
save('connect.json', connectFixtures);

const binary = grpcWebFixtures['unary-binary'];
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
