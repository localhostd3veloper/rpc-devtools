import { cn } from '@/lib/cn';
import { chromeStoreUrl, firefoxStoreUrl } from '@/lib/shared';
import { DemoCallLauncher } from './demo-call-launcher';
import { DevtoolsShortcut } from './devtools-shortcut';
import { MoreLink } from './more-link';
import { RevealSection } from './reveal-section';
import { SectionTitle } from './section-title';

const BODY_TEXT = 'max-w-copy text-pretty text-dim';
const STORE_LINK = 'font-semibold text-bone underline decoration-1 underline-offset-4 hover:decoration-2';

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2">
      <span className="font-mono text-signal tabular-nums">{number}.</span>
      <div className="text-dim">{children}</div>
    </li>
  );
}

export function TryItSection() {
  return (
    <RevealSection id="try" className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div>
        <SectionTitle>Try it on this page</SectionTitle>
        <p className={cn(BODY_TEXT, 'mt-4')}>
          This site runs a small tRPC and Connect backend. Every button sends a real call, so the RPC tab has something to decode.
        </p>
        <ol className="m-0 mt-7 grid list-none gap-4 p-0">
          <Step number={1}>
            Add RPC Devtools to{' '}
            <a href={chromeStoreUrl} className={STORE_LINK}>
              Chrome or Edge
            </a>
            , or to{' '}
            <a href={firefoxStoreUrl} className={STORE_LINK}>
              Firefox
            </a>
            .
          </Step>
          <Step number={2}>
            Open DevTools with <DevtoolsShortcut /> and pick the <strong className="text-bone">RPC</strong> tab. If it is not in the tab bar, look under{' '}
            <code>»</code>.
          </Step>
          <Step number={3}>Send a call. It shows up in the panel as soon as it finishes.</Step>
        </ol>
        <p className={cn(BODY_TEXT, 'mt-7')}>
          Turn on <strong className="text-bone">Live</strong> in the toolbar before sending the streamed batch to watch each row fill in on its own.
        </p>
        <MoreLink href="/docs/quick-start" className="mt-5">
          Quick start
        </MoreLink>
      </div>
      <div>
        <DemoCallLauncher className="pointer-coarse:hidden" />
        <p className="hidden rounded-card border border-line p-6 text-dim pointer-coarse:block">
          DevTools extensions need a desktop browser. Open this page in Chrome, Edge or Firefox on a computer to send the calls.
        </p>
      </div>
    </RevealSection>
  );
}
