import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MASK, redact, redactText, redactUrl } from './redact.ts';

test('masks secret-looking keys at any depth', () => {
  assert.deepEqual(
    redact({
      email: 'ada@example.com',
      password: 'hunter2',
      oauth: { access_token: 'abc', refreshToken: 'def', expiresIn: 3600 },
      auth: { user: 'ada' },
      jwt: 'x',
      credentials: { key: 'k' },
      webhookSignature: 'sha256=abc',
      headers: [{ Authorization: 'Bearer x' }],
      card: { cardNumber: '4242', cvv: 123 },
    }),
    {
      email: 'ada@example.com',
      password: MASK,
      oauth: { access_token: MASK, refreshToken: MASK, expiresIn: 3600 },
      auth: MASK,
      jwt: MASK,
      credentials: MASK,
      webhookSignature: MASK,
      headers: [{ Authorization: MASK }],
      card: { cardNumber: MASK, cvv: MASK },
    },
  );
});

test('leaves look-alike keys, empty secrets and primitives alone', () => {
  assert.deepEqual(redact({ passengers: 2, shipping: 'x', tokenizer: 'bpe', password: '' }), {
    passengers: 2,
    shipping: 'x',
    tokenizer: 'bpe',
    password: '',
  });
  assert.equal(redact('hunter2'), 'hunter2');
  assert.equal(redact(null), null);
});

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl';

test('masks tokens inside values whatever the key', () => {
  assert.deepEqual(redact({ note: `retry with ${JWT} please`, header: 'Bearer abcdef123456', id: 'eyJ' }), {
    note: `retry with ${MASK} please`,
    header: MASK,
    id: 'eyJ',
  });
});

test('masks raw bodies and URLs for copying', () => {
  assert.equal(redactText('{"password":"hunter2","n":1}'), '{\n  "password": "' + MASK + '",\n  "n": 1\n}');
  assert.equal(redactText('\0\0\0\0\x1c{"password":"hun\\"ter2","n":1}\0{"pin": 1234}'), `\0\0\0\0\x1c{"password":"${MASK}","n":1}\0{"pin": "${MASK}"}`);
  assert.equal(redactText(`token=${JWT}`), `token=${MASK}`);
  assert.equal(
    redactUrl('https://x.dev/cb?code=1&access_token=abc&state=s#top'),
    `https://x.dev/cb?code=1&access_token=${MASK}&state=s#top`,
  );
});
