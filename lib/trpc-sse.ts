import type { Call, RawRequest, StreamEvent, StreamState, TimelineMark } from './call.ts';
import { parseSse, type SseEvent } from './sse.ts';
import { isWrapped, parse, unwrap, type ErrorShape } from './trpc.ts';

const EVENT_STREAM = 'text/event-stream';

export const isEventStream = (req: Pick<RawRequest, 'requestHeaders' | 'responseHeaders'>) =>
  Boolean(req.responseHeaders?.['content-type']?.startsWith(EVENT_STREAM) || req.requestHeaders?.accept?.includes(EVENT_STREAM));

const arrivedAt = (timeline: TimelineMark[] | undefined, end: number) => timeline?.find((mark) => mark.offset >= end)?.at;

const procedureOf = (url: URL) => decodeURIComponent(url.pathname.split('/').pop() ?? '');

export function toTrpcError(value: unknown): Call['error'] {
  const shape = unwrap(value) as ErrorShape | null | undefined;
  if (!shape || typeof shape.message !== 'string') return { code: 'ERROR', message: 'The subscription failed without an error body' };
  return { code: shape.data?.code ?? String(shape.code), message: shape.message };
}

function stateOf(events: SseEvent[], streaming: RawRequest['streaming']): StreamState {
  const ended = events.some(({ event }) => event === 'return' || event === 'serialized-error');
  if (ended) return 'ended';
  return streaming === 'open' ? 'open' : 'closed';
}

export function decodeTrpcSse(req: RawRequest): Call[] | null {
  if (!isEventStream(req)) return null;
  const url = new URL(req.url);
  const sse = req.responseDropped ? [] : parseSse(req.responseBody);
  const [first] = sse;
  if (first ? first.event !== 'connected' : !/\/trpc\//.test(url.pathname)) return null;

  const messages = sse.filter(({ event }) => event === 'message');
  const events: StreamEvent[] = messages.map(({ data, id, end }) => ({
    at: arrivedAt(req.timeline, end),
    ...(id && { id }),
    data: unwrap(parse(data)),
  }));
  const failure = sse.find(({ event }) => event === 'serialized-error');
  const rawInput = parse(url.searchParams.get('input'));

  return [
    {
      protocol: 'trpc',
      procedure: procedureOf(url),
      input: isWrapped(rawInput) ? unwrap(rawInput) : rawInput,
      output: events.at(-1)?.data,
      ...(failure && { error: toTrpcError(parse(failure.data)) }),
      transport: 'sse',
      events,
      stream: stateOf(sse, req.streaming),
    },
  ];
}
