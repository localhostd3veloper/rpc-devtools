import type { Metadata } from 'next';
import Link from 'next/link';
import { Mark } from '@/components/mark';
import { CopyDemo } from './copy-demo';
import { DevtoolsDemo } from './devtools-demo';
import { FieldTable } from './field-table';
import { appName, chromeStoreUrl, repoUrl, siteUrl } from '@/lib/shared';
import './home.css';

const protocols = [
  {
    name: 'tRPC v10 and v11',
    wire: 'GET /api/trpc/health,user.byId,team.list?batch=1',
    text: 'Batched and single requests, streamed batches, queries, mutations and error envelopes. superjson Dates, Maps, Sets and BigInts show as values.',
  },
  {
    name: 'Connect',
    wire: 'POST /demo.v1.UserService/GetUser  application/proto',
    text: 'Unary calls in JSON, binary and GET form, server streams, and errors with their code, message and details.',
  },
  {
    name: 'gRPC-web',
    wire: 'POST /demo.v1.UserService/GetUser  application/grpc-web+proto',
    text: 'Binary, text and JSON modes, unary calls and server streams. A call that fails behind an HTTP 200 still shows as an error, with the status from its trailers.',
  },
];

const manifestHead = `{
  "manifest_version": 3,
  "name": "RPC Devtools",
  "description": "Decode tRPC, gRPC-web and Connect …",
  "version": "2.3.0",
  "icons": { "16": "icon/16.png", … },
  "permissions": ["scripting"],
  "optional_host_permissions": ["https://buf.build/*", "*://*/*"],
  "background": { "service_worker": "background.js" },
`;

const manifestPage = '  "devtools_page": "devtools.html"';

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

export default function HomePage() {
  return (
    <div className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="wrap hero">
        <div className="hero-top">
          <h1>Debug tRPC and gRPC. No code changes.</h1>
          <p className="lede">
            An RPC tab for DevTools. tRPC batches split into one row per procedure, superjson unwrapped, gRPC-web and Connect protobuf read with or
            without a schema.
          </p>
          <div className="ctas">
            <a className="btn primary" href={chromeStoreUrl}>
              Add to Chrome
            </a>
            <Link className="btn" href="/docs">
              Read the docs
            </Link>
          </div>
        </div>
        <DevtoolsDemo />
      </div>

      <section className="wrap reads">
        <h2>What it reads</h2>
        <dl>
          {protocols.map((protocol) => (
            <div key={protocol.name}>
              <dt>{protocol.name}</dt>
              <dd>
                <code className="wire">{protocol.wire}</code>
                <p>{protocol.text}</p>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap proto">
        <div className="proto-text">
          <h2>
            Protobuf with or without a <code>.proto</code> file
          </h2>
          <p>
            Binary messages are decoded straight from the wire format. Field numbers are exact and types are guessed from the bytes, so those calls carry
            an &quot;inferred&quot; tag.
          </p>
          <p>
            Drop in your <code>.proto</code> files or a <code>buf build</code> descriptor set and the same call shows field names, enums and timestamps.
            Standard <code>google.rpc</code> error details are named out of the box.
          </p>
        </div>
        <FieldTable />
      </section>

      <section className="wrap copy">
        <CopyDemo />
        <div>
          <h2>Take a call with you</h2>
          <p>Every call copies as a cURL command, as JSON, or as a short summary to paste into an AI chat or an issue.</p>
          <p>
            Passwords, tokens, cookies and JWT-shaped values stay masked in all of them until you tick Show secrets. Binary bodies go through{' '}
            <code>printf</code>, so the cURL replays them byte for byte.
          </p>
        </div>
      </section>

      <section className="band" id="limits">
        <div className="wrap limits">
          <div>
            <h2>What it can&apos;t do yet</h2>
            <Link className="more" href="/docs/limits">
              All known limits
            </Link>
          </div>
          <ul>
            <li>
              <strong>Outputs of streamed tRPC batches</strong>
              <p>
                <code>httpBatchStreamLink</code> cancels its request once the last result arrives, and Chrome then drops the body. You still get each
                procedure and its input. Switch to <code>httpBatchLink</code> while you debug.
              </p>
            </li>
            <li>
              <strong>Live streams</strong>
              <p>DevTools hands a request to extensions only once it finishes, so streams appear at the end. Subscriptions over SSE or WebSockets aren&apos;t shown.</p>
            </li>
            <li>
              <strong>Schemas from the server</strong>
              <p>gRPC reflection can&apos;t run over gRPC-web, so schemas come from files you add.</p>
            </li>
          </ul>
        </div>
      </section>

      <section className="wrap install" id="install">
        <div>
          <h2>Install</h2>
          <p className="intro">Get it from the Chrome Web Store.</p>
          <h3>Chrome or Edge</h3>
          <ol>
            <li>
              Open the <a href={chromeStoreUrl}>Chrome Web Store listing</a> and choose Add to Chrome.
            </li>
            <li>In Edge, allow extensions from other stores when it asks.</li>
            <li>Open DevTools on your app and pick the RPC tab.</li>
          </ol>
          <div className="ctas">
            <a className="btn primary" href={chromeStoreUrl}>
              Add to Chrome
            </a>
          </div>
        </div>
        <div className="privacy">
          <h3>What it can see</h3>
          <p>Its manifest declares no content scripts and no host access. Access is asked for one site at a time: buf.build when you fetch a schema, and the site you are inspecting when you turn on Live. The DevTools page does the work; the background worker registers the Live capture script for the sites you allowed and passes its data to the panel.</p>
          <pre>
            {manifestHead}
            <mark>{manifestPage}</mark>
            {'\n}'}
          </pre>
          <p>It reads requests only while its DevTools window is open. It sends no telemetry, and captured requests never leave your browser.</p>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <span>
            <Mark size={18} />
            MIT licensed
          </span>
          <span className="foot-links">
            <Link href="/docs">Docs</Link>
            <Link href="/changelog">Changelog</Link>
            <a href={repoUrl}>GitHub</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
