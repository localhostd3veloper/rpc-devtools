import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inferMessage } from './protobuf.ts';
import fixtures from '../fixtures/connect.json' with { type: 'json' };

test('infers a nested message, strings, repeated, packed, double, bool and bytes', () => {
  const bytes = new Uint8Array(Buffer.from(fixtures['unary-binary'].responseBody, 'base64'));
  assert.deepEqual(inferMessage(bytes), {
    '#1 varint': 7,
    '#2 string': 'Ada Lovelace',
    '#3 string': 'ada@example.com',
    '#4 string[]': ['admin', 'math'],
    '#5 packed': [3, 1, 4],
    '#6 message': { '#1 string': 'London', '#2 string': 'W1' },
    '#7 double': 12.5,
    '#8 varint': 1,
    '#9 bytes': 'ff d8 ff',
  });
});

test('negative varints, fixed32 and garbage', () => {
  assert.deepEqual(inferMessage(Uint8Array.from([0x08, ...Array(9).fill(0xff), 0x01])), { '#1 varint': -1 });
  assert.deepEqual(inferMessage(Uint8Array.from([0x0d, 0xff, 0xff, 0xff, 0x7f])), { '#1 fixed32': 0x7fffffff });
  assert.equal(inferMessage(Uint8Array.from([0x08])), null);
  assert.equal(inferMessage(Uint8Array.from([0x00, 0x01])), null);
});

test('a nested message that is also printable text', () => {
  const encoder = new TextEncoder();
  const field = (tag: number, payload: Uint8Array) => Uint8Array.from([tag, payload.length, ...payload]);
  const infer = (payload: Uint8Array) => inferMessage(field(0x32, payload));
  const id = '3f2b8c1e-7d4a-4f0b-9a65-1c2d3e4f5a6b';

  assert.deepEqual(infer(field(0x0a, encoder.encode(id))), { '#6 message': { '#1 string': id } });
  assert.deepEqual(infer(field(0x0a, encoder.encode('Ada Lovel'))), { '#6 message': { '#1 string': 'Ada Lovel' } });
  for (const text of ['\n', '\n\n', '\nHello', '\n- one\n- two', 'Hi', 'admin']) {
    assert.deepEqual(infer(encoder.encode(text)), { '#6 string': text });
  }
});
