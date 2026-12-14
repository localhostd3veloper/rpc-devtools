import { useEffect, useState } from 'react';
import type { Call, RawRequest } from '@/lib/call';
import { decodeTrpc } from '@/lib/trpc';

type Row = { id: number; label: string; detail: string };

let nextId = 0;
const json = (v: unknown) => JSON.stringify(v, null, 2) ?? '';

const callRow = (call: Call): Row => ({
  id: nextId++,
  label: `tRPC ${call.error?.code ?? 'OK'} ${call.procedure}`,
  detail: `input:\n${json(call.input)}\n\n${call.error ? `error:\n${json(call.error)}` : `output:\n${json(call.output)}`}`,
});

const rawRow = (req: RawRequest, status: number, encoding: string): Row => ({
  id: nextId++,
  label: `${status} ${req.method} ${req.url}`,
  detail: `request:\n${req.requestBody ?? ''}\n\nresponse${encoding ? ` (${encoding})` : ''}:\n${req.responseBody}`,
});

export default function App() {
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row>();

  useEffect(() => {
    const onFinished = (har: chrome.devtools.network.Request) => {
      har.getContent((content, encoding) => {
        const req: RawRequest = {
          method: har.request.method,
          url: har.request.url,
          requestBody: har.request.postData?.text,
          responseBody: content ?? '',
        };
        const calls = decodeTrpc(req);
        setRows((prev) => [...prev, ...(calls ? calls.map(callRow) : [rawRow(req, har.response.status, encoding)])]);
      });
    };
    chrome.devtools.network.onRequestFinished.addListener(onFinished);
    return () => chrome.devtools.network.onRequestFinished.removeListener(onFinished);
  }, []);

  return (
    <div style={{ display: 'flex', height: '100vh', font: '12px system-ui' }}>
      <ul style={{ flex: 1, overflow: 'auto', margin: 0, padding: 0, listStyle: 'none' }}>
        {rows.map((r) => (
          <li
            key={r.id}
            onClick={() => setSelected(r)}
            style={{ padding: 4, cursor: 'pointer', background: r === selected ? '#def' : undefined }}
          >
            {r.label}
          </li>
        ))}
      </ul>
      {selected && (
        <pre style={{ flex: 1, overflow: 'auto', margin: 0, padding: 8, whiteSpace: 'pre-wrap' }}>{selected.detail}</pre>
      )}
    </div>
  );
}
