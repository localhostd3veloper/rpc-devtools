import assert from 'node:assert/strict';
import test from 'node:test';
import { readHar, toRaw } from './har.ts';

const entry = {
  request: { method: 'POST', url: 'https://x.dev/demo.v1.UserService/GetUser', headers: [{ name: 'Content-Type', value: 'application/proto' }], postData: { text: '\b\u0007' } },
  response: { status: 200, headers: [{ name: 'Content-Type', value: 'application/proto' }], content: { size: 3, text: 'CAc=', encoding: 'base64' } },
  time: 12,
};

test('a HAR file gives its entries, and an entry maps to a raw request with its body', () => {
  const [read] = readHar(JSON.stringify({ log: { version: '1.2', entries: [entry, { not: 'an entry' }] } }));
  assert.deepEqual(toRaw(read!), {
    method: 'POST',
    url: 'https://x.dev/demo.v1.UserService/GetUser',
    status: 200,
    requestHeaders: { 'content-type': 'application/proto' },
    requestBody: '\b\u0007',
    responseHeaders: { 'content-type': 'application/proto' },
    responseBody: 'CAc=',
    responseEncoding: 'base64',
    responseDropped: false,
  });
});

test('an entry whose body was not saved is marked as dropped', () => {
  assert.equal(toRaw({ ...entry, response: { ...entry.response, content: { size: 3 } } }).responseDropped, true);
});

test('files that are not HAR say why', () => {
  assert.throws(() => readHar('nope'), /valid JSON/);
  assert.throws(() => readHar('{"entries":[]}'), /log\.entries/);
});
