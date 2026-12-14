import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MASK, redact } from './redact.ts';

test('masks secret-looking keys at any depth', () => {
  assert.deepEqual(
    redact({
      email: 'ada@example.com',
      password: 'hunter2',
      auth: { access_token: 'abc', refreshToken: 'def', expiresIn: 3600 },
      headers: [{ Authorization: 'Bearer x' }],
      card: { cardNumber: '4242', cvv: 123 },
    }),
    {
      email: 'ada@example.com',
      password: MASK,
      auth: { access_token: MASK, refreshToken: MASK, expiresIn: 3600 },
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
