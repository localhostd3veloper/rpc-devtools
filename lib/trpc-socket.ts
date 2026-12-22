import type { Call, Frame, RawRequest, StreamEvent, StreamState } from './call.ts';
import { isObject, unwrap } from './trpc.ts';
import { isProcedureMethod, isRequestId, isServerMessage, isTrpcSocketFrame, messagesOf, type RequestId, type SocketMessage as Message } from './trpc-socket-frame.ts';
import { toTrpcError } from './trpc-sse.ts';

type Exchange = {
  id: RequestId;
  method: 'query' | 'mutation' | 'subscription';
  path: string;
  input: unknown;
  sentAt: number;
  lastAt: number;
  result?: unknown;
  error?: unknown;
  events: StreamEvent[];
  stream?: StreamState;
};

function startExchange(exchanges: Map<RequestId, Exchange>, m: Message, at: number) {
  if (!isRequestId(m.id) || !isProcedureMethod(m.method) || !isObject(m.params)) return;
  const path = m.params.path;
  if (typeof path !== 'string') return;
  exchanges.set(m.id, { id: m.id, method: m.method as Exchange['method'], path, input: unwrap(m.params.input), sentAt: at, lastAt: at, events: [] });
}

function stopExchange(exchanges: Map<RequestId, Exchange>, m: Message, at: number) {
  const exchange = isRequestId(m.id) ? exchanges.get(m.id) : undefined;
  if (!exchange || exchange.stream) return;
  exchange.stream = 'stopped';
  exchange.lastAt = at;
}

function applyReply(exchanges: Map<RequestId, Exchange>, m: Message, at: number) {
  const exchange = isRequestId(m.id) ? exchanges.get(m.id) : undefined;
  if (!exchange) return;
  exchange.lastAt = at;
  if (m.error !== undefined) {
    exchange.error = m.error;
    if (exchange.method === 'subscription') exchange.stream = 'ended';
    return;
  }
  const result = m.result as Message;
  switch (result.type) {
    case 'data':
      if (exchange.method !== 'subscription') {
        exchange.result = unwrap(result.data);
        return;
      }
      exchange.events.push(eventOf(result, at - exchange.sentAt));
      return;
    case 'stopped':
      exchange.stream ??= 'ended';
      return;
  }
}

function eventOf(result: Message, at: number): StreamEvent {
  const data = unwrap(result.data);
  if (!isRequestId(result.id)) return { at, data };
  const tracked = isObject(data) && 'data' in data ? data.data : data;
  return { at, id: String(result.id), data: tracked };
}

function readFrames(frames: Frame[]) {
  const exchanges = new Map<RequestId, Exchange>();
  for (const frame of frames) {
    for (const m of messagesOf(frame.text)) {
      if (frame.direction === 'receive') {
        if (isServerMessage(m)) applyReply(exchanges, m, frame.at);
        continue;
      }
      if (m.method === 'subscription.stop') stopExchange(exchanges, m, frame.at);
      else startExchange(exchanges, m, frame.at);
    }
  }
  return [...exchanges.values()];
}

function toCall(exchange: Exchange, socketOpen: boolean): Call {
  const base = {
    protocol: 'trpc' as const,
    procedure: exchange.path,
    input: exchange.input,
    transport: 'websocket' as const,
    startOffsetMs: exchange.sentAt,
    durationMs: exchange.lastAt - exchange.sentAt,
    ...(exchange.error !== undefined && { error: toTrpcError(exchange.error) }),
  };
  if (exchange.method === 'subscription') {
    const stream = exchange.stream ?? (socketOpen ? 'open' : 'closed');
    return { ...base, output: exchange.events.at(-1)?.data, events: exchange.events, stream };
  }
  const answered = exchange.error !== undefined || 'result' in exchange;
  return { ...base, output: exchange.result, ...(!answered && { pending: true }) };
}

export function decodeTrpcSocket(req: RawRequest): Call[] | null {
  if (!req.frames?.some((frame) => isTrpcSocketFrame(frame.direction, frame.text))) return null;
  return readFrames(req.frames).map((exchange) => toCall(exchange, req.streaming === 'open'));
}
