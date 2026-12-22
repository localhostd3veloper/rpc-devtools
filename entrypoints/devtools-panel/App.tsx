import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import type { Call, RawRequest } from '@/lib/call';
import { COLUMNS, DEFAULT_WIDTHS, fitColumns, readWidths, resizeColumns, type Widths } from '@/lib/columns';
import { portName, PRESERVE_KEY, type CaptureEvent } from '@/lib/capture';
import { applyLive, claimHar, isStreamRequest, livePattern, liveSource, type LiveCommand, type LiveRecord, type LiveSource } from '@/lib/live';
import { toCurl } from '@/lib/curl';
import { diff } from '@/lib/diff';
import { readHar, toRaw, writeHar, type HarEntry } from '@/lib/har';
import { redact, redactText, redactUrl } from '@/lib/redact';
import { decodeConnect } from '@/lib/connect';
import { decodeGrpcWeb } from '@/lib/grpc-web';
import { decodeTrpc } from '@/lib/trpc';
import { decodeTrpcSocket } from '@/lib/trpc-socket';
import { decodeTrpcSse } from '@/lib/trpc-sse';
import { buildRegistry, type SchemaSource, type Schemas as Built } from '@/lib/schema';
import type { Registry } from '@bufbuild/protobuf';
import { copyText } from './copy';
import { saveTheme, savedTheme, type Theme } from './theme';
import { Ban, Download, Radio, Settings, Upload } from 'lucide-react';
import { Body, Value } from './Json';
import { Schemas } from './Schemas';
import { Replay } from './Replay';
import { Events, STREAM_STATUS, STREAM_SUMMARY, transportLabel } from './Events';

type Row = {
  id: number;
  req: RawRequest;
  httpStatus: number;
  time: number;
  timings?: Timings;
  started?: string;
  call?: Call;
  batch?: { index: number; size: number };
};

const SPLIT_KEY = 'rpc-devtools:split';
const BIG_ROWS_KEY = 'rpc-devtools:big-rows';
const SETTINGS_KEY = 'rpc-devtools:settings-open';
const WIDTHS_KEY = 'rpc-devtools:columns';
const SCHEMAS_KEY = 'rpc-devtools:schemas';
const HEADERS = ['Name', 'Status', 'Type', 'Batch', 'Time'];
const DEFAULT_SPLIT = 0.58;
const STACK_QUERY = '(max-width: 640px)';

let nextId = 0;

const clampSplit = (f: number) => Math.min(0.8, Math.max(0.2, f));
const widthVars = (w: Widths) => Object.fromEntries(COLUMNS.map((c) => [`--w-${c}`, `${w[c]}px`])) as CSSProperties;
const nameOf = (row: Row) => row.call?.procedure ?? new URL(row.req.url).pathname;
const statusOf = ({ call, req, httpStatus }: Row) => {
  if (call?.pending) return req.streaming === 'open' ? 'Waiting' : 'No result';
  if (call?.error) return call.error.code;
  if (call?.stream) return STREAM_STATUS[call.stream];
  return call && !req.responseDropped ? 'OK' : String(httpStatus);
};
const isQuietOk = ({ call }: Row) => Boolean(call?.pending || call?.stream === 'open');
const failed = (row: Row) => (row.call ? Boolean(row.call.error) : row.httpStatus >= 400);
const shortUrl = (row: Row, reveal = false) => {
  const url = new URL(row.req.url);
  return row.call ? url.origin + url.pathname : reveal ? row.req.url : redactUrl(row.req.url);
};

function savedSchemas(): { sources: SchemaSource[]; built: Built } {
  try {
    const sources = JSON.parse(localStorage.getItem(SCHEMAS_KEY) ?? '[]') as SchemaSource[];
    return { sources, built: buildRegistry(sources) };
  } catch {
    return { sources: [], built: buildRegistry([]) };
  }
}

function rowsOf({ entry, content, encoding, streaming, timeline }: Partial<LiveSource> & { entry: HarEntry }, registry: Registry): Row[] {
  const req = toRaw(entry, content ?? undefined, encoding);
  if (streaming) Object.assign(req, { streaming, responseDropped: false });
  if (timeline) req.timeline = timeline;
  const base = { req, httpStatus: entry.response.status, time: entry.time, timings: entry.timings as Timings | undefined, started: entry.startedDateTime };
  const calls = decodeRpc(req, registry) ?? decodeTrpcSocket(req) ?? decodeTrpcSse(req) ?? decodeTrpc(req);
  if (!calls) return [{ ...base, id: nextId++ }];
  const batched = calls.length > 1 && !calls[0]?.transport;
  return calls.map((call, index) => ({ ...base, id: nextId++, call, time: call.durationMs ?? base.time, batch: batched ? { index, size: calls.length } : undefined }));
}

const decodeRpc = (req: RawRequest, registry: Registry) => decodeGrpcWeb(req, registry) ?? decodeConnect(req, registry);

const redecode = (row: Row, registry: Registry): Row =>
  row.call && row.call.protocol !== 'trpc' ? { ...row, call: decodeRpc(row.req, registry)?.[0] ?? row.call } : row;

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const onChange = () => setMatches(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

const Procedure = ({ name, protocol }: { name: string; protocol?: Call['protocol'] }) => {
  const cut = Math.max(name.lastIndexOf('/'), name.lastIndexOf('.')) + 1;
  return (
    <>
      <span className="proc-scope">{name.slice(0, cut)}</span>
      <span className={`proc-leaf ${protocol ?? 'plain'}`}>{name.slice(cut)}</span>
    </>
  );
};

const httpNote = (row: Row) => {
  const shown = statusOf(row);
  return shown === String(row.httpStatus) || (shown === 'OK' && row.httpStatus === 200) ? undefined : `HTTP ${row.httpStatus}`;
};

const Cell = ({ main, sub, big }: { main: ReactNode; sub?: ReactNode; big: boolean }) =>
  big ? (
    <>
      <span className="cell-main">{main}</span>
      <span className="cell-sub">{sub ?? '\u00a0'}</span>
    </>
  ) : (
    main
  );

const ms = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} ms`;

const PROTOCOL: Record<Call['protocol'], { label: string; unit: string }> = {
  trpc: { label: 'tRPC', unit: 'procedure' },
  'grpc-web': { label: 'gRPC-web', unit: 'method' },
  connect: { label: 'Connect', unit: 'method' },
};

type Timings = Partial<Record<'blocked' | 'dns' | 'connect' | 'ssl' | 'send' | 'wait' | 'receive', number>>;

const PHASES = [
  ['blocked', 'Queued'],
  ['dns', 'DNS'],
  ['connect', 'Connect'],
  ['send', 'Send'],
  ['wait', 'Waiting for server'],
  ['receive', 'Download'],
] as const;

const comparable = ({ call, req, httpStatus }: Row) =>
  call ? { input: call.input, ...(call.error ? { error: call.error } : { output: call.output }) } : { status: httpStatus, requestBody: req.requestBody, responseBody: req.responseBody };

const preview = (v: unknown) => {
  if (v === undefined) return '(none)';
  const text = JSON.stringify(v);
  return text.length > 120 ? `${text.slice(0, 119)}…` : text;
};

function Compare({ pinned, row, reveal, onShow }: { pinned: Row; row: Row; reveal: boolean; onShow: () => void }) {
  const shown = (r: Row) => (reveal ? comparable(r) : redact(comparable(r)));
  const changes = diff(shown(pinned), shown(row));
  return (
    <>
      <h3>
        Compared with pinned{' '}
        <button type="button" className="link" onClick={onShow} title="Show the pinned call">
          {nameOf(pinned)}
        </button>
      </h3>
      {changes.length ? (
        <ul className="changes">
          {changes.slice(0, 200).map((c) => (
            <li key={c.path}>
              <code className="change-path">{c.path || '(whole value)'}</code>
              <code className={c.before === undefined ? 'change-none' : 'change-before'}>{preview(c.before)}</code>
              <code className={c.after === undefined ? 'change-none' : 'change-after'}>{preview(c.after)}</code>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Same {row.call ? 'input and result' : 'status and bodies'} as the pinned call.</p>
      )}
    </>
  );
}

function asJson(row: Row, reveal: boolean) {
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

function Timing({ timings }: { timings: Timings }) {
  let offset = 0;
  const phases = PHASES.map(([key, label]) => {
    const duration = Math.max(0, timings[key] ?? 0);
    const start = offset;
    offset += duration;
    return [label, duration, start] as const;
  }).filter(([, duration]) => duration > 0);
  if (!phases.length) return null;
  return (
    <>
      <h3>Timing</h3>
      <div className="timing">
        {phases.map(([label, duration, start]) => (
          <Fragment key={label}>
            <span className="timing-label">{label}</span>
            <span className="timing-track">
              <span className={`timing-bar ${label === 'Waiting for server' ? 'wait' : ''}`} style={{ left: `${(start / offset) * 100}%`, width: `${Math.max(1, (duration / offset) * 100)}%` }} />
            </span>
            <span className="timing-ms">{ms(duration)}</span>
          </Fragment>
        ))}
      </div>
    </>
  );
}

function forAi(row: Row, reveal: boolean) {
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
    `${PROTOCOL[call.protocol].label} ${call.stream ? 'subscription' : PROTOCOL[call.protocol].unit} \`${call.procedure}\` ${outcome} (${via}, ${Math.round(row.time)} ms${row.batch ? `, call ${row.batch.index + 1} of ${row.batch.size} in a batch` : ''}).`,
    `Endpoint: ${shortUrl(row)}`,
    '',
    'Input:',
    call.input === undefined ? '(none)' : json(call.input),
    ...events,
    ...(call.error || !call.events ? ['', call.error ? 'Error:' : 'Output:', json(call.error ?? call.output)] : []),
  ].join('\n');
}

export default function App() {
  const [rows, setRows] = useState<Row[]>([]);
  const [selectedId, setSelectedId] = useState<number>();
  const [pinnedId, setPinnedId] = useState<number>();
  const [filter, setFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [protocol, setProtocol] = useState<Call['protocol'] | ''>('');
  const [status, setStatus] = useState<'' | 'failed' | 'ok'>('');
  const [pageUrl, setPageUrl] = useState('');
  const [liveFor, setLiveFor] = useState<string | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [theme, setTheme] = useState(savedTheme);
  const [raw, setRaw] = useState(false);
  const [preserve, setPreserve] = useState(() => localStorage.getItem(PRESERVE_KEY) === '1');
  const [bigRows, setBigRows] = useState(() => localStorage.getItem(BIG_ROWS_KEY) === '1');
  const [settingsOpen, setSettingsOpen] = useState(() => localStorage.getItem(SETTINGS_KEY) === '1');
  const [split, setSplit] = useState(() => clampSplit(Number(localStorage.getItem(SPLIT_KEY)) || DEFAULT_SPLIT));
  const stacked = useMedia(STACK_QUERY);
  const listRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLElement>(null);
  const dragSplit = useRef(split);
  const [widths, setWidths] = useState(() => readWidths(localStorage.getItem(WIDTHS_KEY)));
  const tableRef = useRef<HTMLTableElement>(null);
  const listWidth = useWidth(listRef);
  const fitted = fitColumns(widths, listWidth);
  const dragColumn = useRef<{ border: number; x: number; start: Widths; next: Widths }>(undefined);
  const preserveRef = useRef(preserve);
  preserveRef.current = preserve;
  const [schemas, setSchemas] = useState(savedSchemas);
  const [schemasOpen, setSchemasOpen] = useState(false);
  const [schemaError, setSchemaError] = useState('');
  const [message, setMessage] = useState('');
  const harInput = useRef<HTMLInputElement>(null);

  const openHar = async (file: File | undefined) => {
    if (!file) return;
    try {
      const entries = readHar(await file.text());
      const added = entries.flatMap((entry) => rowsOf({ entry }, registryRef.current));
      setRows((prev) => [...prev, ...added]);
      const calls = added.filter((r) => r.call).length;
      setMessage(`Opened ${file.name}: ${calls} ${calls === 1 ? 'call' : 'calls'} from ${entries.length} ${entries.length === 1 ? 'request' : 'requests'}.`);
    } catch (e) {
      setMessage(`${file.name} didn't open. ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const saveHar = () => {
    const requests = [...new Map(rows.map((r) => [r.req, r])).values()];
    const har = writeHar(requests, reveal, chrome.runtime.getManifest().version);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([har], { type: 'application/json' }));
    link.download = `rpc-devtools-${new Date().toISOString().replace(/[:.]/g, '-')}.har`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    const count = `${requests.length} ${requests.length === 1 ? 'request' : 'requests'}`;
    setMessage(reveal ? `Saved ${count} with secrets shown.` : `Saved ${count}. Secrets are masked; turn on Show secrets before saving to keep them.`);
  };
  const registryRef = useRef(schemas.built.registry);
  registryRef.current = schemas.built.registry;

  const updateSchemas = (sources: SchemaSource[]) => {
    let built: Built;
    try {
      built = buildRegistry(sources);
    } catch (e) {
      setSchemaError(`That schema didn't load: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    setSchemaError('');
    setSchemas({ sources, built });
    setRows((prev) => prev.map((row) => redecode(row, built.registry)));
    try {
      localStorage.setItem(SCHEMAS_KEY, JSON.stringify(sources));
    } catch {
      setSchemaError('These schemas are too large to save, so they last only until DevTools closes.');
    }
  };

  const liveRecords = useRef(new Map<string, LiveRecord>());
  const clearRows = () => {
    liveRecords.current.clear();
    setRows([]);
    setSelectedId(undefined);
  };

  useEffect(() => {
    const showLive = (record: LiveRecord) => {
      const source = liveSource(record);
      const fresh = rowsOf(source, registryRef.current);
      const old = new Set(record.rowIds);
      fresh.forEach((row, i) => (row.id = record.rowIds[i] ?? row.id));
      record.rowIds = fresh.map((row) => row.id);
      setRows((prev) => {
        const at = prev.findIndex((row) => old.has(row.id));
        if (at < 0) return [...prev, ...fresh];
        const rest = prev.filter((row) => !old.has(row.id));
        return [...rest.slice(0, at), ...fresh, ...rest.slice(at)];
      });
    };
    const forget = (records: Map<string, LiveRecord>) => {
      for (const [id, record] of records) if (record.done && record.har) records.delete(id);
    };

    const port = chrome.runtime.connect({ name: portName(chrome.devtools.inspectedWindow.tabId) });
    port.onMessage.addListener((events: CaptureEvent[]) => {
      const records = liveRecords.current;
      const touched = new Set<LiveRecord>();
      for (const event of events) {
        switch (event.kind) {
          case 'request': {
            const record = claimHar(records, event.entry, event.content, event.encoding);
            if (record) {
              touched.add(record);
              break;
            }
            const added = rowsOf(event, registryRef.current);
            setRows((prev) => [...prev, ...added]);
            break;
          }
          case 'live': {
            const record = applyLive(records, event.event);
            if (record) touched.add(record);
            break;
          }
          case 'navigated':
            if (event.url) setPageUrl(event.url);
            if (preserveRef.current) break;
            records.clear();
            touched.clear();
            setRows([]);
            setSelectedId(undefined);
        }
      }
      touched.forEach(showLive);
      forget(records);
    });
    chrome.devtools.inspectedWindow.eval<string>('location.href', (url, error) => {
      if (!error && typeof url === 'string') setPageUrl(url);
    });
    return () => port.disconnect();
  }, []);

  const pattern = livePattern(pageUrl);
  const liveHost = pattern ? new URL(pageUrl).hostname : '';
  const liveOn = pattern !== null && liveFor === pattern;

  useEffect(() => {
    if (!pattern) return;
    let current = true;
    chrome.runtime
      .sendMessage<LiveCommand, { enabled?: boolean }>({ type: 'live-status', pattern })
      .then((reply) => current && reply?.enabled && setLiveFor(pattern))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [pattern]);

  const toggleLive = async () => {
    if (!pattern) return;
    setLiveBusy(true);
    try {
      if (liveOn) {
        await chrome.runtime.sendMessage<LiveCommand>({ type: 'live-disable', pattern });
        setLiveFor(null);
        setMessage(`Live capture is off for ${liveHost}. Reload the page to take the hook out of it.`);
        return;
      }
      const granted = await browser.permissions.request({ origins: [pattern] });
      if (!granted) {
        setMessage(`Live capture needs access to ${liveHost}. Nothing was changed.`);
        return;
      }
      const reply = await chrome.runtime.sendMessage<LiveCommand, { enabled?: boolean; error?: string }>({
        type: 'live-enable',
        pattern,
        tabId: chrome.devtools.inspectedWindow.tabId,
      });
      if (!reply?.enabled) throw new Error(reply?.error ?? 'The extension did not answer.');
      setLiveFor(pattern);
      setMessage(`Live capture is on for ${liveHost}. Streamed tRPC batches and subscriptions now fill in as each result arrives.`);
    } catch (e) {
      setMessage(`Live capture didn't start. ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLiveBusy(false);
    }
  };

  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (showAll || r.call) &&
        (!protocol || r.call?.protocol === protocol) &&
        (!status || (status === 'failed') === failed(r)) &&
        nameOf(r).toLowerCase().includes(needle),
    );
  }, [rows, filter, showAll, protocol, status]);

  const selected = visible.find((r) => r.id === selectedId);
  const pinned = rows.find((r) => r.id === pinnedId);
  const listed = rows.filter((r) => showAll || r.call);
  const failedCount = listed.filter(failed).length;
  const tally = (pick: (r: Row) => boolean, noun: string) => {
    const total = listed.filter(pick).length;
    const shown = visible.filter(pick).length;
    return `${shown === total ? '' : `${shown} / `}${total} ${noun}${total === 1 ? '' : 's'}`;
  };
  const otherCount = listed.filter((r) => !r.call).length;

  const select = (row: Row | undefined) => {
    if (!row) return;
    setSelectedId(row.id);
    listRef.current?.querySelector(`[data-id="${row.id}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  const onListKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step || !visible.length) return;
    e.preventDefault();
    const at = visible.findIndex((r) => r.id === selectedId);
    select(visible[Math.min(Math.max(at + step, 0), visible.length - 1)]);
  };

  const onPanelKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && selectedId !== undefined && !schemasOpen) setSelectedId(undefined);
  };

  const commitSplit = (f: number) => {
    const next = clampSplit(f);
    dragSplit.current = next;
    bodyRef.current?.style.setProperty('--split', String(next));
    setSplit(next);
    localStorage.setItem(SPLIT_KEY, String(next));
  };

  const onDividerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !bodyRef.current) return;
    const rect = bodyRef.current.getBoundingClientRect();
    const f = clampSplit(stacked ? (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width);
    dragSplit.current = f;
    bodyRef.current.style.setProperty('--split', String(f));
  };

  const commitWidths = (next: Widths) => {
    setWidths(next);
    localStorage.setItem(WIDTHS_KEY, JSON.stringify(next));
  };

  const onColumnDown = (border: number) => (e: PointerEvent<HTMLSpanElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragColumn.current = { border, x: e.clientX, start: fitted, next: fitted };
  };

  const onColumnMove = (e: PointerEvent<HTMLSpanElement>) => {
    const drag = dragColumn.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    drag.next = fitColumns(resizeColumns(drag.start, drag.border, e.clientX - drag.x), listWidth);
    for (const [name, value] of Object.entries(widthVars(drag.next))) tableRef.current?.style.setProperty(name, value);
  };

  const onColumnUp = () => {
    if (dragColumn.current) commitWidths(dragColumn.current.next);
    dragColumn.current = undefined;
  };

  const onColumnKey = (border: number) => (e: KeyboardEvent) => {
    const step = { ArrowLeft: -8, ArrowRight: 8 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    commitWidths(fitColumns(resizeColumns(fitted, border, step), listWidth));
  };

  const onDividerKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -0.05, ArrowUp: -0.05, ArrowRight: 0.05, ArrowDown: 0.05 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    commitSplit(split + step);
  };

  return (
    <div className="panel" onKeyDown={onPanelKey}>
      <header className="toolbar-wrap">
        <div className="toolbar">
          <button
            type="button"
            className="tool icon"
            aria-label="Clear"
            title="Clear"
            onClick={clearRows}
            disabled={!rows.length}
          >
            <Ban size={14} />
          </button>
          <button type="button" className="tool icon" aria-label="Open HAR" title="Open a HAR file exported from the Network panel or another browser" onClick={() => harInput.current?.click()}>
            <Upload size={14} />
          </button>
          <button type="button" className="tool icon" aria-label="Save HAR" title="Save every captured request as a HAR file you can open here again or send with a bug report" onClick={saveHar} disabled={!rows.length}>
            <Download size={14} />
          </button>
          <input
            ref={harInput}
            type="file"
            accept=".har,application/json"
            hidden
            onChange={(e) => {
              void openHar(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <span className="toolbar-sep" aria-hidden="true" />
          <div className="filters">
            <input
              type="search"
              className="filter"
              placeholder="Filter by procedure"
              aria-label="Filter by procedure"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <select className="select" aria-label="Protocol" value={protocol} onChange={(e) => setProtocol(e.target.value as typeof protocol)}>
              <option value="">All protocols</option>
              {(Object.keys(PROTOCOL) as Call['protocol'][]).map((p) => (
                <option key={p} value={p}>
                  {PROTOCOL[p].label}
                </option>
              ))}
            </select>
            <select className="select" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="">Any status</option>
              <option value="failed">Failed</option>
              <option value="ok">Succeeded</option>
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={preserve}
                onChange={(e) => {
                  setPreserve(e.target.checked);
                  localStorage.setItem(PRESERVE_KEY, e.target.checked ? '1' : '0');
                }}
              />
              Preserve log
            </label>
          </div>
          <span className="toolbar-end">
            {reveal && (
              <button type="button" className="tool warn" title="Secret values are visible. Click to mask them again." onClick={() => setReveal(false)}>
                Secrets shown
              </button>
            )}
            <button
              type="button"
              className="tool live"
              aria-pressed={liveOn}
              disabled={!pattern || liveBusy}
              onClick={() => void toggleLive()}
              title={
                !pattern
                  ? 'Live capture works on http and https pages'
                  : liveOn
                    ? `Live capture is on for ${liveHost}. Click to turn it off.`
                    : `Show streamed tRPC results and subscription events on ${liveHost} as they arrive. Asks for access to this site.`
              }
            >
              <Radio size={14} />
              Live
            </button>
            <button type="button" className="tool" onClick={() => setSchemasOpen(true)} title="Add .proto files or a descriptor set">
              Schemas{schemas.sources.length > 0 && <span className="tool-count">{schemas.sources.length}</span>}
            </button>
            <button
              type="button"
              className="tool icon"
              aria-label="Settings"
              title="Settings"
              aria-pressed={settingsOpen}
              aria-expanded={settingsOpen}
              aria-controls="panel-settings"
              onClick={() => {
                setSettingsOpen(!settingsOpen);
                localStorage.setItem(SETTINGS_KEY, settingsOpen ? '0' : '1');
              }}
            >
              <Settings size={14} />
            </button>
          </span>
        </div>
        {settingsOpen && (
          <div className="toolbar settings" id="panel-settings">
            <label className="check" title="Also list requests that are not tRPC, gRPC-web or Connect calls">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              All requests
            </label>
            <label className="check" title="Show a second line per call with the URL, HTTP status, method and time spent waiting for the server, like Big request rows in the Network panel">
              <input
                type="checkbox"
                checked={bigRows}
                onChange={(e) => {
                  setBigRows(e.target.checked);
                  localStorage.setItem(BIG_ROWS_KEY, e.target.checked ? '1' : '0');
                }}
              />
              Big rows
            </label>
            <label className="check" title="Masks values under names like password, token or cookie, and anything shaped like a JWT or Bearer token. It can miss secrets stored under other names, so check before you share a copy.">
              <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} />
              Show secrets
            </label>
            <label className="check theme">
              Theme
              <select
                className="select"
                title="Auto follows the DevTools theme"
                value={theme}
                onChange={(e) => {
                  const next = e.target.value as Theme;
                  setTheme(next);
                  saveTheme(next);
                }}
              >
                <option value="auto">Auto</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
          </div>
        )}
      </header>

      <main
        ref={bodyRef}
        className={selected ? 'body' : 'body solo'}
        data-stacked={stacked || undefined}
        style={{ '--split': split } as CSSProperties}
      >
        <div className="list-pane">
          <div
            className="list"
            ref={listRef}
            tabIndex={0}
            onKeyDown={onListKey}
            aria-label="Captured calls"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void openHar(e.dataTransfer.files[0]);
            }}
          >
            {message && (
              <p className="list-message" role="status">
                <span>{message}</span>
                <button type="button" className="tool close" aria-label="Dismiss" onClick={() => setMessage('')}>
                  ×
                </button>
              </p>
            )}
            {visible.length ? (
              <table ref={tableRef} style={widthVars(fitted)} className={bigRows ? 'big' : undefined}>
                <colgroup>
                  <col />
                  <col className="w-status" />
                  <col className="w-type" />
                  <col className="w-batch" />
                  <col className="w-time" />
                </colgroup>
                <thead>
                  <tr>
                    {HEADERS.map((label, i) => (
                      <th key={label} className={i === HEADERS.length - 1 ? 'num' : undefined}>
                        {label}
                        {i < HEADERS.length - 1 && (
                          <span
                            className="col-handle"
                            role="separator"
                            aria-orientation="vertical"
                            aria-label={`Resize the ${label} and ${HEADERS[i + 1]} columns`}
                            title="Drag to resize, double-click to reset"
                            tabIndex={0}
                            onPointerDown={onColumnDown(i)}
                            onPointerMove={onColumnMove}
                            onPointerUp={onColumnUp}
                            onPointerCancel={onColumnUp}
                            onDoubleClick={() => commitWidths(DEFAULT_WIDTHS)}
                            onKeyDown={onColumnKey(i)}
                          />
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr
                      key={r.id}
                      data-id={r.id}
                      aria-selected={r.id === selectedId}
                      data-pinned={r.id === pinnedId || undefined}
                      className={[failed(r) && 'failed', r.batch?.index === 0 && 'batch-start'].filter(Boolean).join(' ') || undefined}
                      onClick={() => setSelectedId(r.id)}
                    >
                      <td className="name" title={reveal ? r.req.url : redactUrl(r.req.url)}>
                        <Cell big={bigRows} main={<Procedure name={nameOf(r)} protocol={r.call?.protocol} />} sub={new URL(r.req.url).host + new URL(r.req.url).pathname} />
                      </td>
                      <td title={statusOf(r)}>
                        <Cell big={bigRows} main={<span className={failed(r) ? 'state bad' : statusOf(r) === 'OK' || isQuietOk(r) ? 'state ok' : 'state'}>{statusOf(r)}</span>} sub={httpNote(r)} />
                      </td>
                      <td>
                        <Cell
                          big={bigRows}
                          main={r.call ? <span className={`badge ${r.call.protocol}`}>{PROTOCOL[r.call.protocol].label}</span> : <span className="muted">{r.req.method}</span>}
                          sub={r.call ? (transportLabel(r.call) ?? r.req.method) : undefined}
                        />
                      </td>
                      <td className="muted">
                        {r.batch && <Cell big={bigRows} main={`${r.batch.index + 1} of ${r.batch.size}`} />}
                        {r.call?.events && <Cell big={bigRows} main={`${r.call.events.length} events`} />}
                      </td>
                      <td className="num muted" title={r.timings?.wait ? `Total ${ms(r.time)}, waiting for server ${ms(r.timings.wait)}` : undefined}>
                        <Cell big={bigRows} main={`${Math.round(r.time)} ms`} sub={r.timings?.wait ? ms(r.timings.wait) : undefined} />
                      </td>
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
                    : 'tRPC, gRPC-web and Connect calls from this tab appear here when they finish. Reload the page to capture calls made before DevTools opened, or drop a HAR file here to read one someone sent you.'}
                </p>
              </div>
            )}
          </div>
          <footer className="summary" aria-label="Summary">
            <span className="count">
              {tally((r) => Boolean(r.call), 'call')}
              {otherCount > 0 && `, ${tally((r) => !r.call, 'other request')}`}
            </span>
            {failedCount > 0 && (
              <button
                type="button"
                className="failed-count"
                aria-pressed={status === 'failed'}
                title={status === 'failed' ? 'Show every status' : 'Show only failed calls'}
                onClick={() => setStatus(status === 'failed' ? '' : 'failed')}
              >
                {failedCount} failed
              </button>
            )}
          </footer>
        </div>

        {selected && (
          <>
            <div
              className="divider"
              role="separator"
              tabIndex={0}
              aria-label="Resize details"
              aria-orientation={stacked ? 'horizontal' : 'vertical'}
              aria-valuemin={20}
              aria-valuemax={80}
              aria-valuenow={Math.round(split * 100)}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={onDividerMove}
              onPointerUp={() => commitSplit(dragSplit.current)}
              onDoubleClick={() => commitSplit(DEFAULT_SPLIT)}
              onKeyDown={onDividerKey}
            />
            <section className="detail" aria-label="Call details">
              <Detail
                key={selected.id}
                row={selected}
                reveal={reveal}
                raw={raw}
                onRaw={setRaw}
                onClose={() => setSelectedId(undefined)}
                onSchemas={() => setSchemasOpen(true)}
                pinned={pinned}
                onPin={() => setPinnedId(pinnedId === selected.id ? undefined : selected.id)}
                onShowPinned={() => select(pinned)}
                registry={schemas.built.registry}
              />
            </section>
          </>
        )}
      </main>
      <Schemas
        open={schemasOpen}
        sources={schemas.sources}
        services={schemas.built.services}
        error={schemaError}
        onAdd={(added) => updateSchemas([...schemas.sources.filter((s) => !added.some((a) => a.name === s.name)), ...added])}
        onRemove={(name) => updateSchemas(schemas.sources.filter((s) => s.name !== name))}
        onClose={() => {
          setSchemasOpen(false);
          setSchemaError('');
        }}
      />
    </div>
  );
}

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

type DetailProps = {
  row: Row;
  reveal: boolean;
  raw: boolean;
  onRaw: (raw: boolean) => void;
  onClose: () => void;
  onSchemas: () => void;
  pinned?: Row;
  onPin: () => void;
  onShowPinned: () => void;
  registry: Registry;
};

function Detail({ row, reveal, raw, onRaw, onClose, onSchemas, pinned, onPin, onShowPinned, registry }: DetailProps) {
  const isPinned = pinned?.id === row.id;
  const { call, req } = row;
  const query = [...new URL(req.url).searchParams];
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <>
      <div className="detail-head">
        <div className="detail-title">
          <h2>
            {nameOf(row)
              .split(/(?<=[./])/)
              .map((part, i) => (
                <Fragment key={i}>
                  {part}
                  <wbr />
                </Fragment>
              ))}
          </h2>
          <button type="button" className="tool close" aria-label="Close details" title="Close (Esc)" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="detail-actions">
          {call && (
            <div className="segmented" role="group" aria-label="View">
              {(
                [
                  [false, 'Decoded', 'Show the decoded call'],
                  [true, 'Raw', 'Show the request as it went over the wire'],
                ] as const
              ).map(([value, label, title]) => (
                <button key={label} type="button" aria-pressed={raw === value} title={title} onClick={() => onRaw(value)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="segmented" role="group" aria-label="Copy">
            <span className="segmented-label">Copy</span>
            {(
              [
                ['AI', 'Copy for AI: a short summary to paste into a chat', () => forAi(row, reveal)],
                ['JSON', 'Copy the decoded call as JSON', () => asJson(row, reveal)],
                ['cURL', 'Copy the request as a cURL command', () => toCurl(req, reveal)],
              ] as const
            ).filter(([label]) => label !== 'cURL' || call?.transport !== 'websocket').map(([label, title, text]) => (
              <button key={label} type="button" title={title} onClick={() => setCopied(copyText(text()) ? label : '')}>
                <span className="swap" data-on={copied === label}>
                  <span>{label}</span>
                  <span aria-hidden={copied !== label}>Copied</span>
                </span>
              </button>
            ))}
          </div>
          <div className="segmented">
            <button
              type="button"
              aria-pressed={isPinned}
              onClick={onPin}
              title={isPinned ? 'Stop comparing against this call' : 'Pin this call, then select another to see what changed'}
            >
              {isPinned ? 'Pinned' : 'Pin'}
            </button>
          </div>
          {!call?.transport && <Replay key={row.id} req={req} call={call} index={row.batch?.index ?? 0} registry={registry} />}
        </div>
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
        <p className="url" title={reveal ? req.url : redactUrl(req.url)}>
          {shortUrl(row, reveal)}
        </p>
      </div>
      {pinned && !isPinned && <Compare pinned={pinned} row={row} reveal={reveal} onShow={onShowPinned} />}
      {call && !raw ? (
        <>
          <h3>Input{call.inferred && <InferredTag onClick={onSchemas} />}</h3>
          {call.input === undefined ? <p className="muted">No input</p> : <Value value={call.input} label="Input" reveal={reveal} />}
          {call.events ? (
            <Events call={call} req={req} reveal={reveal} />
          ) : (
            <>
              <h3>
                {call.error ? 'Error' : 'Output'}
                {call.inferred && !call.error && <InferredTag onClick={onSchemas} />}
              </h3>
              {call.pending ? (
                <p className="muted">
                  {req.streaming === 'open' ? 'Waiting for the server to send this result.' : 'The connection ended before this result arrived.'}
                </p>
              ) : req.responseDropped ? (
                <DroppedBody req={req} />
              ) : call.error ? (
                <Value value={call.error} label="Error" reveal={reveal} />
              ) : call.output === undefined ? (
                <p className="muted">No output</p>
              ) : (
                <Value value={call.output} label="Output" reveal={reveal} />
              )}
            </>
          )}
        </>
      ) : (
        <>
          {query.length > 0 && (
            <>
              <h3>Query</h3>
              <Value value={Object.fromEntries(query)} label="Query" reveal={reveal} />
            </>
          )}
          <h3>Request body</h3>
          <Body text={req.requestBody} label="Request body" reveal={reveal} />
          <h3>Response body{req.responseEncoding === 'base64' ? ' (base64)' : ''}</h3>
          {req.responseDropped ? <DroppedBody req={req} /> : <Body text={req.responseBody} label="Response body" reveal={reveal} />}
        </>
      )}
      {row.timings && <Timing timings={row.timings} />}
    </>
  );
}
