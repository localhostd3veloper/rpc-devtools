import type { Call, RawRequest, StreamState, TimelineMark } from './call.ts';
import { latin1, text } from './envelope.ts';
import { rpcStreamFormat } from './live.ts';

export type StreamMessage = { value: unknown; end: number };

export const arrivedAt = (timeline: TimelineMark[] | undefined, end: number) => timeline?.find((mark) => mark.offset >= end)?.at;

export const streamState = (hasEnded: boolean, streaming: RawRequest['streaming']): StreamState => (hasEnded ? 'ended' : (streaming ?? 'closed'));

export function streamFields(req: RawRequest, messages: StreamMessage[], hasEnded: boolean): Pick<Call, 'events' | 'stream'> {
  return {
    events: messages.map(({ value, end }) => ({ at: arrivedAt(req.timeline, end), data: value })),
    stream: streamState(hasEnded, req.streaming),
  };
}

export function readableBody(req: RawRequest, body: string): string {
  if (!req.streaming || rpcStreamFormat(req.requestHeaders ?? {}) !== 'json') return body;
  const bytes = latin1(body);
  return bytes ? text(bytes) : body;
}
