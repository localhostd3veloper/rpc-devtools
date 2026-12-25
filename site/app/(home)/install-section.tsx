import { chromeStoreUrl } from '@/lib/shared';
import { ButtonLink } from './button-link';
import { MoreLink } from './more-link';
import { RevealSection } from './reveal-section';
import { SectionTitle } from './section-title';

type Permission = { name: string; isManifestKey: boolean; when: string; why: string };

const permissions: Permission[] = [
  {
    name: 'devtools_page',
    isManifestKey: true,
    when: 'Always',
    why: 'Reads finished requests from the Network panel, only while DevTools is open on the tab.',
  },
  {
    name: 'scripting',
    isManifestKey: true,
    when: 'With Live',
    why: 'Registers the Live script that reads streams as they arrive. No warning at install.',
  },
  {
    name: 'The site you inspect',
    isManifestKey: false,
    when: 'With Live',
    why: 'Asked for one site at a time when you turn Live on, and given back when you turn it off.',
  },
  {
    name: 'buf.build',
    isManifestKey: true,
    when: 'On request',
    why: 'Asked for when you fetch a schema from the Buf Schema Registry.',
  },
];

const limits = [
  'Streams show up when they finish unless Live is on. Live reads fetch, EventSource and WebSocket, so streams from Google\'s grpc-web client always wait.',
  'tRPC subscription events and WebSocket calls need Live.',
  'gRPC reflection cannot run over gRPC-web, so schemas come from files you add.',
];

export function InstallSection() {
  return (
    <RevealSection id="install" className="mb-24 grid grid-cols-1 gap-x-16 gap-y-8 md:mb-35 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-y-18">
      <div>
        <SectionTitle>Add it to DevTools</SectionTitle>
        <p className="mt-4 max-w-copy text-pretty text-dim">Free and MIT licensed. Runs in Chrome and Edge. Open DevTools on your app and pick the RPC tab.</p>
        <ButtonLink tone="primary" href={chromeStoreUrl} className="mt-9">
          Add to Chrome
        </ButtonLink>
      </div>

      <div>
        <h3 className="mb-5 text-lg font-semibold tracking-tight">What it asks for</h3>
        <dl className="m-0 grid gap-5.5">
          {permissions.map((permission) => (
            <div key={permission.name}>
              <dt className="flex items-baseline gap-3">
                {permission.isManifestKey ? (
                  <code className="font-mono text-sm text-bone">{permission.name}</code>
                ) : (
                  <span className="font-semibold text-bone">{permission.name}</span>
                )}
                <span className="rounded-[5px] border border-line px-2 py-px font-mono text-xs text-ash">{permission.when}</span>
              </dt>
              <dd className="mt-1.5 max-w-[60ch] text-dim">{permission.why}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-7 text-bone">No telemetry. Captured calls never leave your browser.</p>
      </div>

      <div
        id="limits"
        className="grid grid-cols-1 gap-y-4 rounded-card border border-line p-6 md:p-8 lg:col-span-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-2"
      >
        <h3 className="text-lg font-semibold tracking-tight">Not yet</h3>
        <ul className="m-0 grid list-none gap-3 p-0 text-dim lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
        <MoreLink href="/docs/limits" className="self-start">
          All known limits
        </MoreLink>
      </div>
    </RevealSection>
  );
}
