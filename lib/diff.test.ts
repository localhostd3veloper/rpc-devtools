import assert from 'node:assert/strict';
import test from 'node:test';
import { diff } from './diff.ts';

test('lists changed, added and removed leaves by path', () => {
  const before = { input: { id: 7, tags: ['a', 'b'] }, output: { name: 'Ada', 'x-y': 1 } };
  const after = { input: { id: 8, tags: ['a'] }, output: { name: 'Ada', email: 'ada@example.com', 'x-y': 2 } };
  assert.deepEqual(diff(before, after), [
    { path: 'input.id', before: 7, after: 8 },
    { path: 'input.tags[1]', before: 'b' },
    { path: 'output["x-y"]', before: 1, after: 2 },
    { path: 'output.email', after: 'ada@example.com' },
  ]);
});

test('identical values have no changes, and a type change is one change', () => {
  assert.deepEqual(diff({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), []);
  assert.deepEqual(diff({ a: { b: 1 } }, { a: 'gone' }), [{ path: 'a', before: { b: 1 }, after: 'gone' }]);
});
