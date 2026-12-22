import type { Registry } from '@bufbuild/protobuf';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { portName, type CaptureEvent } from '@/lib/capture';
import { applyLive, claimHar, liveSource, type LiveRecord } from '@/lib/live';
import { rowsOf, type Row } from './rows';

type Options = { registry: Registry; preserve: boolean; onNavigated: () => void };

function placeLive(setRows: Dispatch<SetStateAction<Row[]>>, record: LiveRecord, registry: Registry) {
  const fresh = rowsOf(liveSource(record), registry);
  const old = new Set(record.rowIds);
  fresh.forEach((row, i) => (row.id = record.rowIds[i] ?? row.id));
  record.rowIds = fresh.map((row) => row.id);
  setRows((prev) => {
    const at = prev.findIndex((row) => old.has(row.id));
    if (at < 0) return [...prev, ...fresh];
    const rest = prev.filter((row) => !old.has(row.id));
    return [...rest.slice(0, at), ...fresh, ...rest.slice(at)];
  });
}

function forgetFinished(records: Map<string, LiveRecord>) {
  for (const [id, record] of records) if (record.done && record.har) records.delete(id);
}

export function useCapture({ registry, preserve, onNavigated }: Options) {
  const [rows, setRows] = useState<Row[]>([]);
  const [pageUrl, setPageUrl] = useState('');
  const records = useRef(new Map<string, LiveRecord>());
  const latest = useRef({ registry, preserve, onNavigated });
  latest.current = { registry, preserve, onNavigated };

  useEffect(() => {
    const port = chrome.runtime.connect({ name: portName(chrome.devtools.inspectedWindow.tabId) });
    port.onMessage.addListener((events: CaptureEvent[]) => {
      const live = records.current;
      const touched = new Set<LiveRecord>();
      for (const event of events) {
        switch (event.kind) {
          case 'request': {
            const record = claimHar(live, event.entry, event.content, event.encoding);
            if (record) {
              touched.add(record);
              break;
            }
            const added = rowsOf(event, latest.current.registry);
            setRows((prev) => [...prev, ...added]);
            break;
          }
          case 'live': {
            const record = applyLive(live, event.event);
            if (record) touched.add(record);
            break;
          }
          case 'navigated':
            if (event.url) setPageUrl(event.url);
            if (latest.current.preserve) break;
            live.clear();
            touched.clear();
            setRows([]);
            latest.current.onNavigated();
        }
      }
      touched.forEach((record) => placeLive(setRows, record, latest.current.registry));
      forgetFinished(live);
    });
    chrome.devtools.inspectedWindow.eval<string>('location.href', (url, error) => {
      if (!error && typeof url === 'string') setPageUrl(url);
    });
    return () => port.disconnect();
  }, []);

  const clear = () => {
    records.current.clear();
    setRows([]);
  };

  return { rows, setRows, pageUrl, clear };
}
