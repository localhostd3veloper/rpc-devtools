import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Call, RawRequest } from '@/lib/call';
import { decodeTrpc } from '@/lib/trpc';
import { Body, Value } from './Json';

type Row = {
  id: number;
  req: RawRequest;
  httpStatus: number;
  time: number;
  call?: Call;
  batch?: { index: number; size: number };
};

let nextId = 0;

const nameOf = (row: Row) => row.call?.procedure ?? new URL(row.req.url).pathname;
const statusOf = (row: Row) => (row.call ? (row.call.error?.code ?? 'OK') : String(row.httpStatus));
const failed = (row: Row) => (row.call ? Boolean(row.call.error) : row.httpStatus >= 400);

export default function App() {
  const [rows, setRows] = useState<Row[]>([]);
  const [selectedId, setSelectedId] = useState<number>();
  const [filter, setFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onFinished = (har: chrome.devtools.network.Request) => {
      har.getContent((content) => {
        const req: RawRequest = {
          method: har.request.method,
          url: har.request.url,
          requestBody: har.request.postData?.text,
          responseBody: content ?? '',
        };
        const base = { req, httpStatus: har.response.status, time: har.time };
        const calls = decodeTrpc(req);
        const added: Row[] = calls
          ? calls.map((call, index) => ({
              ...base,
              id: nextId++,
              call,
              batch: calls.length > 1 ? { index, size: calls.length } : undefined,
            }))
          : [{ ...base, id: nextId++ }];
        setRows((prev) => [...prev, ...added]);
      });
    };
    chrome.devtools.network.onRequestFinished.addListener(onFinished);
    return () => chrome.devtools.network.onRequestFinished.removeListener(onFinished);
  }, []);

  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return rows.filter((r) => (showAll || r.call) && nameOf(r).toLowerCase().includes(needle));
  }, [rows, filter, showAll]);

  const selected = visible.find((r) => r.id === selectedId);
  const callCount = rows.filter((r) => r.call).length;

  const onListKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step || !visible.length) return;
    e.preventDefault();
    const at = visible.findIndex((r) => r.id === selectedId);
    const next = visible[Math.min(Math.max(at + step, 0), visible.length - 1)];
    if (!next) return;
    setSelectedId(next.id);
    listRef.current?.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="panel">
      <header className="toolbar">
        <button type="button" className="tool" onClick={() => setRows([])} disabled={!rows.length}>
          Clear
        </button>
        <span className="sep" />
        <input
          type="search"
          className="filter"
          placeholder="Filter by procedure"
          aria-label="Filter by procedure"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <label className="check">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          All requests
        </label>
        <span className="count">
          {callCount} {callCount === 1 ? 'call' : 'calls'}
        </span>
      </header>

      <main className="body">
        <div className="list" ref={listRef} tabIndex={0} onKeyDown={onListKey} aria-label="Captured calls">
          {visible.length ? (
            <table>
              <colgroup>
                <col />
                <col className="w-status" />
                <col className="w-type" />
                <col className="w-batch" />
                <col className="w-time" />
              </colgroup>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Type</th>
                  <th>Batch</th>
                  <th className="num">Time</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr
                    key={r.id}
                    data-id={r.id}
                    aria-selected={r.id === selectedId}
                    className={failed(r) ? 'failed' : undefined}
                    onClick={() => setSelectedId(r.id)}
                  >
                    <td className="name" title={r.req.url}>
                      {nameOf(r)}
                    </td>
                    <td>{statusOf(r)}</td>
                    <td>{r.call ? <span className="badge">tRPC</span> : <span className="muted">{r.req.method}</span>}</td>
                    <td className="muted">{r.batch && `${r.batch.index + 1} of ${r.batch.size}`}</td>
                    <td className="num muted">{Math.round(r.time)} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">
              <h1>{rows.length ? 'No matching calls' : 'No RPC calls yet'}</h1>
              <p>
                {rows.length
                  ? 'Nothing matches the current filter.'
                  : 'tRPC requests from this tab appear here when they finish. Reload the page to capture calls made before DevTools opened.'}
              </p>
            </div>
          )}
        </div>

        <section className="detail" aria-label="Call details">
          {selected ? <Detail key={selected.id} row={selected} /> : <p className="empty muted">Select a call to see its input and output.</p>}
        </section>
      </main>
    </div>
  );
}

function Detail({ row }: { row: Row }) {
  const { call, req } = row;
  return (
    <>
      <div className="detail-head">
        <h2>{nameOf(row)}</h2>
        <p className="meta">
          <span className={failed(row) ? 'status bad' : 'status'}>{statusOf(row)}</span>
          <span>
            {req.method} {row.httpStatus}
          </span>
          <span>{Math.round(row.time)} ms</span>
          {row.batch && (
            <span>
              {row.batch.index + 1} of {row.batch.size} in batch
            </span>
          )}
        </p>
        <p className="url" title={req.url}>
          {req.url}
        </p>
      </div>
      {call ? (
        <>
          <h3>Input</h3>
          {call.input === undefined ? <p className="muted">No input</p> : <Value value={call.input} label="Input" />}
          <h3>{call.error ? 'Error' : 'Output'}</h3>
          {call.error ? (
            <Value value={call.error} label="Error" />
          ) : call.output === undefined ? (
            <p className="muted">No output</p>
          ) : (
            <Value value={call.output} label="Output" />
          )}
        </>
      ) : (
        <>
          <h3>Request body</h3>
          <Body text={req.requestBody} label="Request body" />
          <h3>Response body</h3>
          <Body text={req.responseBody} label="Response body" />
        </>
      )}
    </>
  );
}
