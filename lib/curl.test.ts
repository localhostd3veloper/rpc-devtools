import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { toCurl } from './curl.ts';
import { MASK } from './redact.ts';
import grpcWeb from '../fixtures/grpc-web.json' with { type: 'json' };

test('json post with masked secrets', () => {
  const curl = toCurl(
    {
      method: 'POST',
      url: 'https://x.dev/api/trpc/auth.login?batch=1',
      requestHeaders: { 'content-type': 'application/json', cookie: 'sid=1', 'content-length': '40', ':authority': 'x.dev' },
      requestBody: `{"0":{"email":"a@b.c","password":"it's secret"}}`,
      responseBody: '',
    },
    false,
  );
  assert.equal(
    curl,
    [
      `curl 'https://x.dev/api/trpc/auth.login?batch=1'`,
      `-H 'content-type: application/json'`,
      `-H 'cookie: ${MASK}'`,
      `--data-raw '{\n  "0": {\n    "email": "a@b.c",\n    "password": "${MASK}"\n  }\n}'`,
    ].join(' \\\n  '),
  );
});

test('binary bodies go through printf byte for byte', () => {
  const req = grpcWeb['unary-binary'];
  const curl = toCurl(req, true);
  assert.match(curl, /^printf '\\000\\000\\000\\000\\002\\010\\007' \| curl/);
  const printed = execFileSync('sh', ['-c', curl.split(' | ')[0]!]);
  assert.deepEqual([...printed], [...Buffer.from(req.requestBody, 'latin1')]);
});

test('GET has no method flag and quotes single quotes', () => {
  assert.equal(toCurl({ method: 'GET', url: "https://x.dev/a?q=it's", responseBody: '' }, true), `curl 'https://x.dev/a?q=it'\\''s'`);
  assert.equal(toCurl({ method: 'DELETE', url: 'https://x.dev/a', responseBody: '' }, true), `curl 'https://x.dev/a' \\\n  -X DELETE`);
});
