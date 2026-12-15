'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Mark } from '@/components/mark';
import './devtools-demo.css';

type Tab = 'network' | 'rpc';

const networkRows = [
  {
    name: 'health,user.byId,team.list?batch=1&input=%7B%220%22%3A%7B%22json%22%3Anull%7D%2C%221%22%3A%7B%22json%22%3A%7B%22id%22%3A1%7D%7D%7D',
    status: '200',
    time: '19 ms',
  },
  { name: 'GetUser', status: '200', time: '2 ms' },
  { name: 'GetUser', status: '200', time: '1 ms' },
];

const rawResponse =
  '[{"result":{"data":{"json":{"status":"ok"}}}},{"result":{"data":{"json":{"id":1,"name":"Ada Lovelace"}}}},{"result":{"data":{"json":{"team":"Platform","plan":{"tier":"pro","seats":12},"members":[{"id":1,"name":"Ada Lovelace","role":"owner","joinedAt":"2025-03-02T09:00:00.000Z"},{"id":2,"name":"Grace Hopper","role":"admin","joinedAt":"2025-06-18T14:30:00.000Z"}]},"meta":{"values":{"members.0.joinedAt":["Date"],"members.1.joinedAt":["Date"]}}}}}]';

const rpcRows = [
  { name: 'health', status: 'OK', type: 'tRPC', batch: '1 of 3', time: '19 ms', split: 0 },
  { name: 'user.byId', status: 'OK', type: 'tRPC', batch: '2 of 3', time: '19 ms', split: 1 },
  { name: 'team.list', status: 'OK', type: 'tRPC', batch: '3 of 3', time: '19 ms', split: 2, selected: true },
  { name: 'demo.v1.UserService/GetUser', status: 'OK', type: 'Connect', batch: '', time: '2 ms', split: 3 },
  { name: 'demo.v1.UserService/GetUser', status: 'NOT_FOUND', type: 'gRPC-web', batch: '', time: '1 ms', split: 4, error: true },
];

const output: { depth: number; key: string; value?: string; kind?: 'string' | 'number' | 'muted' }[] = [
  { depth: 0, key: 'team', value: '"Platform"', kind: 'string' },
  { depth: 0, key: 'plan', value: '{…}', kind: 'muted' },
  { depth: 1, key: 'tier', value: '"pro"', kind: 'string' },
  { depth: 1, key: 'seats', value: '12', kind: 'number' },
  { depth: 0, key: 'members', value: 'Array(2)', kind: 'muted' },
  { depth: 1, key: '0', value: '{…}', kind: 'muted' },
  { depth: 2, key: 'id', value: '1', kind: 'number' },
  { depth: 2, key: 'name', value: '"Ada Lovelace"', kind: 'string' },
  { depth: 2, key: 'role', value: '"owner"', kind: 'string' },
  { depth: 2, key: 'joinedAt', value: '"2025-03-02T09:00:00.000Z"', kind: 'string' },
];

const quietTabs = ['Elements', 'Console', 'Sources'];

export function DevtoolsDemo() {
  const [tab, setTab] = useState<Tab>('rpc');
  const [intro, setIntro] = useState<'play' | 'wait' | null>('play');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIntro((state) => (state === 'wait' ? 'play' : state));
          observer.disconnect();
        } else {
          setIntro((state) => (state === 'play' ? 'wait' : state));
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function choose(next: Tab) {
    setIntro(null);
    setTab(next);
  }

  return (
    <div ref={ref} className="demo" data-tab={tab} data-intro={intro ?? undefined}>
      <div className="demo-tabs" role="tablist" aria-label="DevTools panels">
        {quietTabs.map((name) => (
          <span key={name} className="demo-tab quiet" aria-hidden="true">
            {name}
          </span>
        ))}
        <button
          type="button"
          role="tab"
          id="demo-tab-network"
          aria-selected={tab === 'network'}
          aria-controls="demo-pane-network"
          className="demo-tab tab-network"
          onClick={() => choose('network')}
        >
          Network
        </button>
        <button
          type="button"
          role="tab"
          id="demo-tab-rpc"
          aria-selected={tab === 'rpc'}
          aria-controls="demo-pane-rpc"
          className="demo-tab tab-rpc"
          onClick={() => choose('rpc')}
        >
          <Mark size={13} />
          RPC
          <svg className="demo-pointer" width="18" height="22" viewBox="0 0 18 22" aria-hidden="true">
            <path d="M1.5 1.5v16.2l4.3-4.1 2.9 6.6 3-1.3-2.9-6.5 6-.4z" fill="#ECE9E2" stroke="#0E0F11" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className="demo-body">
        <div
          id="demo-pane-network"
          role="tabpanel"
          aria-labelledby="demo-tab-network"
          className="demo-pane pane-network"
          inert={tab !== 'network'}
        >
          <p className="sr-only">
            The Network tab lists one request named health,user.byId,team.list with a raw superjson response, and two GetUser requests that both
            returned HTTP 200.
          </p>
          <div className="demo-split" aria-hidden="true">
            <div className="demo-list">
              <div className="demo-row head net">
                <span>Name</span>
                <span>Status</span>
                <span>Time</span>
              </div>
              {networkRows.map((row, i) => (
                <div key={i} className={i === 0 ? 'demo-row net selected' : 'demo-row net'}>
                  <span className="mono clip">{row.name}</span>
                  <span>{row.status}</span>
                  <span className="num">{row.time}</span>
                </div>
              ))}
            </div>
            <div className="demo-detail">
              <div className="demo-subtabs">
                <span>Headers</span>
                <span>Payload</span>
                <span>Preview</span>
                <span className="on">Response</span>
              </div>
              <p className="raw">{rawResponse}</p>
            </div>
          </div>
        </div>

        <div
          id="demo-pane-rpc"
          role="tabpanel"
          aria-labelledby="demo-tab-rpc"
          className="demo-pane pane-rpc"
          inert={tab !== 'rpc'}
        >
          <p className="sr-only">
            The RPC tab splits that request into three tRPC calls, health, user.byId and team.list, and shows the decoded output of team.list. The
            last GetUser call shows as a gRPC-web NOT_FOUND error.
          </p>
          <div className="demo-split" aria-hidden="true">
            <div className="demo-list">
              <div className="demo-row head rpc">
                <span>Name</span>
                <span>Status</span>
                <span>Type</span>
                <span className="batch">Batch</span>
                <span>Time</span>
              </div>
              {rpcRows.map((row) => (
                <div
                  key={row.split}
                  className={['demo-row rpc', row.selected && 'selected', row.error && 'error', row.split > 2 && 'later']
                    .filter(Boolean)
                    .join(' ')}
                  style={{ '--r': row.split } as CSSProperties}
                >
                  <span className="mono clip">{row.name}</span>
                  <span className="clip">{row.status}</span>
                  <span>
                    <span className={`badge ${row.type === 'tRPC' ? 'trpc' : row.type === 'Connect' ? 'connect' : 'grpc'}`}>{row.type}</span>
                  </span>
                  <span className="batch">{row.batch}</span>
                  <span className="num">{row.time}</span>
                </div>
              ))}
            </div>
            <div className="demo-detail">
              <div className="demo-call">
                <span className="mono strong">team.list</span>
                <span className="meta">
                  <b>OK</b> GET 200 · 19 ms · 3 of 3 in batch
                </span>
              </div>
              <div className="demo-label">Output</div>
              <div className="tree">
                {output.map((line, n) => (
                  <div key={n} className="tree-line" style={{ '--d': line.depth, '--n': n } as CSSProperties}>
                    <span className="k">{line.key}:</span> <span className={line.kind}>{line.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
