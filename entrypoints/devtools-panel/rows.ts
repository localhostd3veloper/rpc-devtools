import type { Registry } from '@bufbuild/protobuf';
import type { Call, RawRequest } from '@/lib/call';
import { decodeConnect } from '@/lib/connect';
import { decodeGrpcWeb } from '@/lib/grpc-web';
import { toRaw, type HarEntry } from '@/lib/har';
import type { LiveSource } from '@/lib/live';
import { redactUrl } from '@/lib/redact';
import { decodeTrpc } from '@/lib/trpc';
import { decodeTrpcSocket } from '@/lib/trpc-socket';
import { decodeTrpcSse } from '@/lib/trpc-sse';
import type { Span } from '@/lib/waterfall';
import { eventNoun, STREAM_STATUS } from './Events';

export type Timings = Partial<Record<'blocked' | 'dns' | 'connect' | 'ssl' | 'send' | 'wait' | 'receive', number>>;

export const PHASES = [
  ['blocked', 'Queued'],
  ['dns', 'DNS'],
  ['connect', 'Connect'],
  ['send', 'Send'],
  ['wait', 'Waiting for server'],
  ['receive', 'Download'],
] as const;

export function phasesOf(timings: Timings | undefined) {
  let startMs = 0;
  return PHASES.map(([key, label]) => {
    const phase = { label, durationMs: Math.max(0, timings?.[key] ?? 0), startMs };
    startMs += phase.durationMs;
    return phase;
  }).filter(({ durationMs }) => durationMs > 0);
}

export type Row = {
  id: number;
  req: RawRequest;
  httpStatus: number;
  time: number;
  timings?: Timings;
  started?: string;
  call?: Call;
  batch?: { index: number; size: number };
};

export type RowSource = Partial<LiveSource> & { entry: HarEntry };

export const PROTOCOL: Record<Call['protocol'], { label: string; unit: string }> = {
  trpc: { label: 'tRPC', unit: 'procedure' },
  'grpc-web': { label: 'gRPC-web', unit: 'method' },
  connect: { label: 'Connect', unit: 'method' },
};

let nextId = 0;

export const ms = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} ms`;

export const duration = (durationMs: number) => (durationMs >= 1000 ? `${(durationMs / 1000).toFixed(2)} s` : `${Math.round(durationMs)} ms`);

export const eventCount = (call: Call) => {
  const count = call.events?.length ?? 0;
  return `${count} ${eventNoun(call)}${count === 1 ? '' : 's'}`;
};

export const nameOf = (row: Row) => row.call?.procedure ?? new URL(row.req.url).pathname;

export const statusOf = ({ call, req, httpStatus }: Row) => {
  if (call?.pending) return req.streaming === 'open' ? 'Waiting' : 'No result';
  if (call?.error) return call.error.code;
  if (call?.stream) return STREAM_STATUS[call.stream];
  return call && !req.responseDropped ? 'OK' : String(httpStatus);
};

export const isQuietOk = ({ call }: Row) => Boolean(call?.pending || call?.stream === 'open');

export const isStillOpen = ({ call, req }: Row) => call?.stream === 'open' || Boolean(call?.pending && req.streaming === 'open');

export function spanOf(row: Row): Span | undefined {
  const requestStartMs = Date.parse(row.started ?? '');
  if (Number.isNaN(requestStartMs)) return undefined;
  return {
    startMs: requestStartMs + (row.call?.startOffsetMs ?? 0),
    durationMs: row.time,
    isOpen: isStillOpen(row),
    eventOffsetsMs: row.call?.events?.flatMap((event) => (event.at === undefined ? [] : [event.at])) ?? [],
    phases: row.call?.transport === 'websocket' ? undefined : row.timings,
  };
}

export const failed = (row: Row) => (row.call ? Boolean(row.call.error) : row.httpStatus >= 400);

export const shortUrl = (row: Row, reveal = false) => {
  const url = new URL(row.req.url);
  return row.call ? url.origin + url.pathname : reveal ? row.req.url : redactUrl(row.req.url);
};

export const httpNote = (row: Row) => {
  const shown = statusOf(row);
  return shown === String(row.httpStatus) || (shown === 'OK' && row.httpStatus === 200) ? undefined : `HTTP ${row.httpStatus}`;
};

const decodeRpc = (req: RawRequest, registry: Registry) => decodeGrpcWeb(req, registry) ?? decodeConnect(req, registry);

export function rowsOf({ entry, content, encoding, streaming, timeline }: RowSource, registry: Registry): Row[] {
  const req = toRaw(entry, content ?? undefined, encoding);
  if (streaming) Object.assign(req, { streaming, responseDropped: false });
  if (timeline) req.timeline = timeline;
  const base = { req, httpStatus: entry.response.status, time: entry.time, timings: entry.timings as Timings | undefined, started: entry.startedDateTime };
  const calls = decodeRpc(req, registry) ?? decodeTrpcSocket(req) ?? decodeTrpcSse(req) ?? decodeTrpc(req);
  if (!calls) return [{ ...base, id: nextId++ }];
  const batched = calls.length > 1 && !calls[0]?.transport;
  return calls.map((call, index) => ({ ...base, id: nextId++, call, time: call.durationMs ?? base.time, batch: batched ? { index, size: calls.length } : undefined }));
}

export const redecode = (row: Row, registry: Registry): Row =>
  row.call && row.call.protocol !== 'trpc' ? { ...row, call: decodeRpc(row.req, registry)?.[0] ?? row.call } : row;
