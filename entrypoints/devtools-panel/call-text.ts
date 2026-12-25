import type { Call } from '@/lib/call';
import { redact, redactText, redactUrl } from '@/lib/redact';
import { STREAM_SUMMARY, transportLabel } from './Events';
import { PROTOCOL, shortUrl, type Row } from './rows';

function unitOf(call: Call) {
  if (!call.stream) return PROTOCOL[call.protocol].unit;
  return call.protocol === 'trpc' ? 'subscription' : 'server stream';
}

export function asJson(row: Row, reveal: boolean) {
  const { call, req } = row;
  const value = call
    ? {
        protocol: call.protocol,
        procedure: call.procedure,
        input: call.input,
        ...(call.events ? { stream: call.stream, events: call.events } : {}),
        ...(call.error ? { error: call.error } : call.events ? {} : { output: call.output }),
      }
    : { method: req.method, url: req.url, status: row.httpStatus, requestBody: req.requestBody, responseBody: req.responseBody };
  return JSON.stringify(reveal ? value : redact(value), null, 2);
}

export function forAi(row: Row, reveal: boolean) {
  const json = (v: unknown) => '```json\n' + JSON.stringify(reveal ? v : redact(v), null, 2) + '\n```';
  const { call, req } = row;
  if (!call) {
    const text = (t: string) => (reveal ? t : redactText(t));
    return [`${req.method} ${reveal ? req.url : redactUrl(req.url)} returned HTTP ${row.httpStatus} in ${Math.round(row.time)} ms.`, '', 'Request body:', req.requestBody ? text(req.requestBody) : '(empty)', '', 'Response body:', req.responseBody ? text(req.responseBody) : '(empty)'].join('\n');
  }
  const outcome = call.error ? `failed with ${call.error.code}` : call.stream ? STREAM_SUMMARY[call.stream] : 'succeeded';
  const via = call.transport ? `over ${transportLabel(call)}` : `HTTP ${req.method} ${row.httpStatus}`;
  const events = call.events ? ['', `Events (${call.events.length}):`, json(call.events)] : [];
  return [
    `${PROTOCOL[call.protocol].label} ${unitOf(call)} \`${call.procedure}\` ${outcome} (${via}, ${Math.round(row.time)} ms${row.batch ? `, call ${row.batch.index + 1} of ${row.batch.size} in a batch` : ''}).`,
    `Endpoint: ${shortUrl(row)}`,
    '',
    'Input:',
    call.input === undefined ? '(none)' : json(call.input),
    ...events,
    ...(call.error || !call.events ? ['', call.error ? 'Error:' : 'Output:', json(call.error ?? call.output)] : []),
  ].join('\n');
}
