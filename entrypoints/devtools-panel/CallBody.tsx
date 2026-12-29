import type { Call, RawRequest } from '@/lib/call';
import { isStreamRequest } from '@/lib/live';
import { readableBody } from '@/lib/rpc-stream';
import { Events } from './Events';
import { Body, Value } from './Json';

const DroppedBody = ({ req }: { req: RawRequest }) => (
  <p className="notice">
    {isStreamRequest(req.requestHeaders ?? {})
      ? `This batch came from httpBatchStreamLink, which cancels its request as soon as the last result arrives.
        Chrome throws away the body of a cancelled request, so the outputs never reach DevTools; the Network tab
        shows it as "(canceled)". Procedures and inputs are still here. To see outputs, turn on Live in the toolbar,
        which reads each result as it arrives, then run the request again.`
      : `Chrome didn't keep this response body, so there's nothing to decode. The Network tab shows the same thing as
        "Failed to load response data". It usually happens when the page navigates or reloads while the request is in
        flight, or when DevTools runs out of buffer for large responses. Turn on Preserve log in the Network tab,
        which makes Chrome keep bodies across navigations, then run the request again.`}
  </p>
);

const InferredTag = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    className="tag"
    onClick={onClick}
    title="Decoded without a schema for this method: field numbers are real, field types are guesses. Click to add a .proto."
  >
    inferred
  </button>
);

type DecodedProps = { call: Call; req: RawRequest; reveal: boolean; onSchemas: () => void };

function Outcome({ call, req, reveal }: Omit<DecodedProps, 'onSchemas'>) {
  if (call.pending) {
    return <p className="muted">{req.streaming === 'open' ? 'Waiting for the server to send this result.' : 'The connection ended before this result arrived.'}</p>;
  }
  if (req.responseDropped) return <DroppedBody req={req} />;
  if (call.error) return <Value value={call.error} label="Error" reveal={reveal} />;
  if (call.output === undefined) return <p className="muted">No output</p>;
  return <Value value={call.output} label="Output" reveal={reveal} />;
}

export function DecodedInput({ call, reveal, onSchemas }: Omit<DecodedProps, 'req'>) {
  return (
    <>
      <h3>Input{call.inferred && <InferredTag onClick={onSchemas} />}</h3>
      {call.input === undefined ? <p className="muted">No input</p> : <Value value={call.input} label="Input" reveal={reveal} />}
    </>
  );
}

export function DecodedOutput({ call, req, reveal, onSchemas }: DecodedProps) {
  if (call.events) return <Events call={call} req={req} reveal={reveal} />;
  return (
    <>
      <h3>
        {call.error ? 'Error' : 'Output'}
        {call.inferred && !call.error && <InferredTag onClick={onSchemas} />}
      </h3>
      <Outcome call={call} req={req} reveal={reveal} />
    </>
  );
}

type RawProps = { req: RawRequest; reveal: boolean };

export function RawRequestBody({ req, reveal }: RawProps) {
  const query = [...new URL(req.url).searchParams];
  return (
    <>
      {query.length > 0 && (
        <>
          <h3>Query</h3>
          <Value value={Object.fromEntries(query)} label="Query" reveal={reveal} />
        </>
      )}
      <h3>Request body</h3>
      <Body text={readableBody(req, req.requestBody ?? '')} label="Request body" reveal={reveal} />
    </>
  );
}

export function RawResponseBody({ req, reveal }: RawProps) {
  return (
    <>
      <h3>Response body{req.responseEncoding === 'base64' ? ' (base64)' : ''}</h3>
      {req.responseDropped ? <DroppedBody req={req} /> : <Body text={readableBody(req, req.responseBody)} label="Response body" reveal={reveal} />}
    </>
  );
}
