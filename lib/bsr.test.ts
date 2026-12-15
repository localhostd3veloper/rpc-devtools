import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fetchModule, parseModule } from './bsr.ts';
import { buildRegistry } from './schema.ts';

const recorded = readFileSync(new URL('../fixtures/bsr-petapis.binpb', import.meta.url));

test('module names are read from the forms people paste', () => {
  assert.deepEqual(parseModule('buf.build/acme/petapis'), { module: 'buf.build/acme/petapis' });
  assert.deepEqual(parseModule(' acme/petapis '), { module: 'buf.build/acme/petapis' });
  assert.deepEqual(parseModule('https://buf.build/acme/petapis'), { module: 'buf.build/acme/petapis' });
  assert.deepEqual(parseModule('buf.build/acme/petapis:v1.2'), { module: 'buf.build/acme/petapis', version: 'v1.2' });
  assert.deepEqual(parseModule('https://buf.build/acme/petapis/tree/main'), { module: 'buf.build/acme/petapis', version: 'main' });
  assert.equal(parseModule('petapis'), null);
  assert.equal(parseModule('acme/pet/apis'), null);
  assert.equal(parseModule('evil.example/acme/petapis'), null);
});

test('a fetched module becomes a descriptor set with its imports, ready for the registry', async () => {
  let sent: { url: string; init: RequestInit } | undefined;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    sent = { url, init };
    return new Response(recorded, { status: 200, headers: { 'content-type': 'application/proto' } });
  }) as typeof fetch;

  const source = await fetchModule({ module: 'buf.build/acme/petapis', version: 'main' }, 'tok', fakeFetch);
  assert.equal(source.name, 'buf.build/acme/petapis:main');
  assert.equal(sent!.url, 'https://buf.build/buf.reflect.v1beta1.FileDescriptorSetService/GetFileDescriptorSet');
  assert.equal((sent!.init.headers as Record<string, string>).authorization, 'Bearer tok');
  assert.deepEqual([...(sent!.init.body as Uint8Array)], [...Buffer.from('\n\x16buf.build/acme/petapis\x12\x04main', 'latin1')]);

  const { registry, services } = buildRegistry([source]);
  assert.deepEqual(services[source.name], ['pet.v1.PetStoreService']);
  assert.ok(registry.getMessage('google.type.Money'));
});

test('registry errors say what to do', async () => {
  const answer = (status: number, body: object) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  const ref = { module: 'buf.build/acme/secret' };
  await assert.rejects(fetchModule(ref, '', answer(404, { code: 'not_found', message: 'x' })), /wasn't found\. If it is private, add a token/);
  await assert.rejects(fetchModule(ref, 'bad', answer(401, { code: 'unauthenticated', message: 'invalid token' })), /rejected that token/);
  await assert.rejects(fetchModule(ref, 'tok', answer(404, { code: 'not_found', message: 'reference "nope" not found' })), /answered 404: reference "nope" not found/);
  await assert.rejects(fetchModule(ref, '', (async () => new Response(new Uint8Array(), { status: 200 })) as unknown as typeof fetch), /sent no files/);
});
