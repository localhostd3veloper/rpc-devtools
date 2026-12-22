import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatSse, parseSse } from './sse.ts';

test('events split on blank lines, with named events, multi-line data and ids', () => {
  const text = 'event: connected\ndata: {}\n\n\ndata: line 1\ndata: line 2\nid: 7\n\n: a comment\n\n';
  assert.deepEqual(parseSse(text), [
    { event: 'connected', data: '{}', end: 27 },
    { event: 'message', data: 'line 1\nline 2', id: '7', end: 61 },
  ]);
});

test('an event without its closing blank line has not arrived yet', () => {
  assert.deepEqual(parseSse('data: 1\n\ndata: 2\n'), [{ event: 'message', data: '1', end: 9 }]);
});

test('CRLF line endings are read the same as LF', () => {
  assert.deepEqual(parseSse('event: return\r\ndata: \r\n\r\n'), [{ event: 'return', data: '', end: 25 }]);
});

test('a formatted event reads back as the same event', () => {
  const text = formatSse('message', '{"a":1}\n{"b":2}', 'x') + formatSse('serialized-error', '{}');
  assert.deepEqual(
    parseSse(text).map(({ event, data, id }) => ({ event, data, id })),
    [
      { event: 'message', data: '{"a":1}\n{"b":2}', id: 'x' },
      { event: 'serialized-error', data: '{}', id: undefined },
    ],
  );
});
