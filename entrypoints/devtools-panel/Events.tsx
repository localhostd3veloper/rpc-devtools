import { useState } from 'react';
import type { Call, RawRequest, StreamState } from '@/lib/call';
import { EventItem } from './EventItem';
import { Value } from './Json';
import { useFollow } from './use-follow';

const PAGE_SIZE = 100;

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
  open: 'Listening for new data from the server.',
  ended: 'The server ended the stream.',
  stopped: 'The page stopped the stream.',
  closed: 'The connection closed before the server ended the stream.',
};

const TRANSPORT_LABEL: Record<NonNullable<Call['transport']>, string> = {
  sse: 'SSE',
  websocket: 'WebSocket',
};

export const transportLabel = (call: Call | undefined) => (call?.transport ? TRANSPORT_LABEL[call.transport] : undefined);

export const eventNoun = (call: Call) => (call.protocol === 'trpc' ? 'event' : 'message');

function EmptyEvents({ call, req }: { call: Call; req: RawRequest }) {
  if (call.transport === 'sse' && req.streaming === undefined) {
    return (
      <p className="notice">
        Chrome doesn't pass the events of an EventSource to extensions, only the request once it closes. Turn on Live in
        the toolbar to see each event as it arrives, then subscribe again.
      </p>
    );
  }
  return <p className="muted">{call.stream === 'open' ? `No ${eventNoun(call)}s yet.` : `No ${eventNoun(call)}s arrived.`}</p>;
}

type Props = { call: Call; req: RawRequest; reveal: boolean };

export function Events({ call, req, reveal }: Props) {
  const events = call.events ?? [];
  const isOpen = call.stream === 'open';
  const [shownCount, setShownCount] = useState(PAGE_SIZE);
  const [bulk, setBulk] = useState({ version: 0, isExpanded: false });
  const { endRef, isFollowing, toggleFollow } = useFollow(events.length, isOpen);
  const firstShown = Math.max(0, events.length - shownCount);
  const label = eventNoun(call) === 'event' ? 'Event' : 'Message';
  return (
    <>
      {call.error && (
        <>
          <h3>Error</h3>
          <Value value={call.error} label="Error" reveal={reveal} />
        </>
      )}
      <div className="events-head">
        <h3>
          {label}s <span className="tool-count">{events.length}</span>
        </h3>
        {call.stream && (
          <span className="stream-note" role="status" title={STREAM_NOTE[call.stream]}>
            {STREAM_NOTE[call.stream]}
          </span>
        )}
        {isOpen && (
          <button type="button" className="tool" aria-pressed={isFollowing} onClick={toggleFollow} title="Keep the newest in view. Scroll up to stop.">
            Follow
          </button>
        )}
        {events.length > 1 && (
          <button type="button" className="tool" onClick={() => setBulk({ version: bulk.version + 1, isExpanded: !bulk.isExpanded })}>
            {bulk.isExpanded ? 'Collapse all' : 'Expand all'}
          </button>
        )}
      </div>
      {firstShown > 0 && (
        <button type="button" className="tool events-earlier" onClick={() => setShownCount(shownCount + PAGE_SIZE)}>
          Show {Math.min(PAGE_SIZE, firstShown)} earlier ({firstShown} hidden)
        </button>
      )}
      {events.length ? (
        <ol className="events" start={firstShown + 1}>
          {events.slice(firstShown).map((event, i) => {
            const index = firstShown + i;
            return (
              <EventItem
                key={`${bulk.version}-${index}`}
                event={event}
                previousAt={events[index - 1]?.at}
                position={index + 1}
                label={label}
                reveal={reveal}
                defaultOpen={bulk.version === 0 ? index === 0 : bulk.isExpanded}
              />
            );
          })}
        </ol>
      ) : (
        <EmptyEvents call={call} req={req} />
      )}
      <div ref={endRef} />
    </>
  );
}
