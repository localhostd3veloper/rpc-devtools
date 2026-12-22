import type { Call, RawRequest, StreamState } from '@/lib/call';
import { Value } from './Json';

export const STREAM_STATUS: Record<StreamState, string> = {
  open: 'Open',
  ended: 'Ended',
  stopped: 'Stopped',
  closed: 'Closed',
};

export const STREAM_SUMMARY: Record<StreamState, string> = {
  open: 'is still open',
  ended: 'was ended by the server',
  stopped: 'was stopped by the page',
  closed: 'lost its connection',
};

const STREAM_NOTE: Record<StreamState, string> = {
  open: 'Still open. New events appear here as the server sends them.',
  ended: 'The server ended the subscription.',
  stopped: 'The page unsubscribed.',
  closed: 'The connection closed before the server ended the subscription.',
};

const TRANSPORT_LABEL: Record<NonNullable<Call['transport']>, string> = {
  sse: 'SSE',
  websocket: 'WebSocket',
};

export const transportLabel = (call: Call | undefined) => (call?.transport ? TRANSPORT_LABEL[call.transport] : undefined);

const offset = (at: number | undefined) => (at === undefined ? '' : `+${at < 10 ? at.toFixed(1) : Math.round(at)} ms`);

function EmptyEvents({ call, req }: { call: Call; req: RawRequest }) {
  if (call.transport === 'sse' && req.streaming === undefined) {
    return (
      <p className="notice">
        Chrome doesn't pass the events of an EventSource to extensions, only the request once it closes. Turn on Live in
        the toolbar to see each event as it arrives, then subscribe again.
      </p>
    );
  }
  return <p className="muted">{call.stream === 'open' ? 'No events yet.' : 'No events arrived.'}</p>;
}

export function Events({ call, req, reveal }: { call: Call; req: RawRequest; reveal: boolean }) {
  const events = call.events ?? [];
  return (
    <>
      <h3>
        Events <span className="muted">{events.length}</span>
      </h3>
      {call.stream && <p className="muted stream-note">{STREAM_NOTE[call.stream]}</p>}
      {events.length ? (
        <ol className="events">
          {events.map((event, i) => (
            <li key={i}>
              <span className="event-head">
                <span>{i + 1}</span>
                <span className="event-at">{offset(event.at)}</span>
                {event.id && <code title="Tracked event id">id {event.id}</code>}
              </span>
              <Value value={event.data} label={`Event ${i + 1}`} reveal={reveal} />
            </li>
          ))}
        </ol>
      ) : (
        <EmptyEvents call={call} req={req} />
      )}
      {call.error && (
        <>
          <h3>Error</h3>
          <Value value={call.error} label="Error" reveal={reveal} />
        </>
      )}
    </>
  );
}
