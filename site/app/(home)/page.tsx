import type { Metadata } from 'next';
import { CopyDemo } from './copy-demo';
import { DevtoolsDemo } from './devtools-demo';
import { FieldTable } from './field-table';
import { InstallSection } from './install-section';
import { LiveTimeline } from './live-timeline';
import { Tour } from './tour';
import { TryItSection } from './try-it-section';
import { cn } from '@/lib/cn';
import { appName, chromeStoreUrl, repoUrl, siteUrl } from '@/lib/shared';
import { ButtonLink } from './button-link';
import { MoreLink } from './more-link';
import { MotionProvider } from './motion-provider';
import { RevealSection } from './reveal-section';
import { RpcPrimerSection } from './rpc-primer-section';
import { SectionTitle } from './section-title';
import { SiteFooter } from './site-footer';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: appName,
  url: siteUrl,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Chrome',
  description: 'A DevTools panel that decodes tRPC, gRPC-web and Connect calls.',
  installUrl: chromeStoreUrl,
  downloadUrl: chromeStoreUrl,
  codeRepository: repoUrl,
  license: `${repoUrl}/blob/main/LICENSE`,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

const BODY_TEXT = 'max-w-copy text-pretty text-dim';

export default function HomePage() {
  return (
    <MotionProvider>
      <div className="text-base leading-[1.6] text-bone antialiased [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:text-bone">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <div className="mx-auto mt-10 w-full max-w-page px-6 md:mt-16">
          <div className="grid grid-cols-1 items-end gap-y-6 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[900px]:gap-x-12 min-[900px]:gap-y-7">
            <h1 className="col-span-full max-w-[20ch] text-display font-bold tracking-display text-balance">Debug tRPC and gRPC. No code changes.</h1>
            <p className="max-w-[56ch] text-lg text-pretty text-dim">
              An RPC tab for DevTools. tRPC batches split into one row per procedure, superjson unwrapped, gRPC-web and Connect protobuf read with or
              without a schema.
            </p>
            <div className="mt-1 flex flex-wrap gap-3 min-[900px]:mt-0">
              <ButtonLink tone="primary" href={chromeStoreUrl}>
                Add to Chrome
              </ButtonLink>
              <ButtonLink href="/docs">Read the docs</ButtonLink>
            </div>
          </div>
          <DevtoolsDemo />
        </div>

        <RevealSection>
          <SectionTitle className="mb-7">What it reads</SectionTitle>
          <Tour />
        </RevealSection>

        <RpcPrimerSection />

        <RevealSection className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <SectionTitle>Streamed batches, as they arrive</SectionTitle>
            <p className={cn(BODY_TEXT, 'mt-4')}>
              With <code>httpBatchStreamLink</code>, a slow procedure no longer holds up the rest. Turn on Live in the toolbar and each row fills in
              when its result does.
            </p>
            <MoreLink href="/docs/live-capture" className="mt-5">
              How Live works
            </MoreLink>
          </div>
          <LiveTimeline />
        </RevealSection>

        <RevealSection className="grid gap-10">
          <div>
            <SectionTitle>
              Protobuf with or without a <code>.proto</code> file
            </SectionTitle>
            <p className={cn(BODY_TEXT, 'mt-4')}>
              Field numbers are read straight from the wire. Add your <code>.proto</code> files or a <code>buf build</code> descriptor set and the same
              call shows field names, enums and timestamps.
            </p>
          </div>
          <FieldTable />
        </RevealSection>

        <RevealSection className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <div className="order-1 lg:order-none">
            <CopyDemo />
          </div>
          <div>
            <SectionTitle>Take a call with you</SectionTitle>
            <p className={cn(BODY_TEXT, 'mt-4')}>Every call copies as a cURL command, as JSON, or as a short summary to paste into an AI chat or an issue.</p>
            <p className={cn(BODY_TEXT, 'mt-4')}>
              Passwords, tokens, cookies and JWT-shaped values stay masked in all of them until you tick Show secrets. Binary bodies go through{' '}
              <code>printf</code>, so the cURL replays them byte for byte.
            </p>
          </div>
        </RevealSection>

        <TryItSection />
        <InstallSection />
        <SiteFooter />
      </div>
    </MotionProvider>
  );
}
