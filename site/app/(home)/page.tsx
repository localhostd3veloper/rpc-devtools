import Link from 'next/link';
import { Mark } from '@/components/mark';
import { downloadUrl, repoUrl } from '@/lib/shared';
import './home.css';

export default function HomePage() {
  return (
    <div className="home">
      <div className="wrap hero">
        <p className="wire" aria-hidden="true">
          <span className="head">00 00 00 00 0b</span> 0a 09 <span className="name">74 65 61 6d 2e 6c 69 73 74</span> 12 04 08 01 10 14
          &nbsp;→&nbsp; <span className="name">team.list</span>
        </p>
        <h1>tRPC, gRPC-web and Connect calls, decoded in DevTools</h1>
        <p className="lede">
          Batches split into one row per procedure, superjson unwrapped, protobuf read with or without a schema. Your app stays as it is.
        </p>
        <div className="ctas">
          <a className="btn primary" href={downloadUrl}>
            Download
          </a>
          <Link className="btn" href="/docs">
            Read the docs
          </Link>
        </div>
        <div className="shot">
          <img
            src="/screenshots/trpc-batch-dark.png"
            width={2560}
            height={1240}
            alt="The RPC panel listing tRPC, Connect and gRPC-web calls, with the team.list procedure from a three-call batch open and its superjson output decoded."
          />
        </div>
      </div>

      <section className="wrap reads">
        <h2>What it reads</h2>
        <dl>
          <div>
            <dt>tRPC v11</dt>
            <dd>Batched and single requests, streamed batches, queries, mutations and error envelopes. superjson Dates, Maps, Sets and BigInts show as values.</dd>
          </div>
          <div>
            <dt>Connect</dt>
            <dd>Unary calls in JSON, binary and GET form, server streams, and errors with their code, message and details.</dd>
          </div>
          <div>
            <dt>gRPC-web</dt>
            <dd>Binary, text and JSON modes, unary calls and server streams. Status and message come from the trailers.</dd>
          </div>
        </dl>
      </section>

      <section className="wrap split">
        <div className="shot">
          <img
            src="/screenshots/connect-inferred-dark.png"
            width={2560}
            height={1440}
            loading="lazy"
            alt="A binary Connect GetUser call decoded without a schema: numbered fields holding strings, a repeated string, packed numbers, a nested address, a double and bytes."
          />
        </div>
        <div>
          <h2>
            Protobuf with or without a <code>.proto</code> file
          </h2>
          <p>
            Binary messages are decoded straight from the wire format. Field numbers are exact. Types are guessed from the bytes, so those calls carry an
            &quot;inferred&quot; tag.
          </p>
          <p>
            Drop in your <code>.proto</code> files or a <code>buf build</code> descriptor set and the same call shows field names, enums and timestamps.
            Standard <code>google.rpc</code> error details are named out of the box.
          </p>
          <span className="tag">inferred</span>
        </div>
      </section>

      <section className="wrap">
        <h2>Take a call with you</h2>
        <div className="bento">
          <div className="cell feature">
            <div className="pic">
              <img
                src="/screenshots/grpc-web-error-dark.png"
                width={2560}
                height={1040}
                loading="lazy"
                alt="A gRPC-web GetUser call that returned HTTP 200 with a NOT_FOUND status in its trailers, shown as an error with its timing."
              />
            </div>
            <div className="text">
              <h3>Errors look like errors</h3>
              <p>A gRPC-web call can fail behind an HTTP 200. The panel reads the status from the trailers and marks the row.</p>
            </div>
          </div>
          <div className="cell">
            <h3>Copy as cURL</h3>
            <p>Replays the request. Binary bodies are sent byte for byte.</p>
            <pre>{`curl 'http://localhost:5180/api/trpc/auth.login' \\
  -H 'content-type: application/json' \\
  --data-raw '{"json":{"email":"ada@example.com","password":"••••••"}}'`}</pre>
          </div>
          <div className="cell">
            <h3>Secrets stay masked</h3>
            <p>Passwords, tokens, cookies and JWT-shaped values are hidden until you choose to show them. Copies are masked too.</p>
          </div>
          <div className="cell">
            <h3>Copy for an AI chat</h3>
            <p>A short summary of the call, or the decoded call as JSON, ready to paste into a chat or an issue.</p>
          </div>
        </div>
      </section>

      <section className="band" id="limits">
        <div className="wrap limits">
          <h2>What it can&apos;t do yet</h2>
          <ul>
            <li>
              <strong>Outputs of streamed tRPC batches</strong> <code>httpBatchStreamLink</code> cancels its request once the last result arrives, and
              Chrome then drops the body. You still get each procedure and its input. Switch to <code>httpBatchLink</code> while you debug.
            </li>
            <li>
              <strong>Live streams</strong> DevTools hands a request to extensions only once it finishes, so streams appear at the end. Subscriptions over
              SSE or WebSockets aren&apos;t shown.
            </li>
            <li>
              <strong>Schemas from the server</strong> gRPC reflection can&apos;t run over gRPC-web, so schemas come from files you add.
            </li>
          </ul>
          <Link className="more" href="/docs/limits">
            All known limits →
          </Link>
        </div>
      </section>

      <section className="wrap install" id="install">
        <div>
          <h2>Install</h2>
          <p className="intro">Store listings are on the way. Until then, load the zip from the latest release.</p>
          <h3>Chrome or Edge</h3>
          <ol>
            <li>
              Unzip <code>rpc-devtools-1.0.0-chrome.zip</code>.
            </li>
            <li>
              Open <code>chrome://extensions</code> and turn on Developer mode.
            </li>
            <li>Choose Load unpacked and pick the folder.</li>
          </ol>
          <h3>Firefox</h3>
          <ol>
            <li>
              Open <code>about:debugging#/runtime/this-firefox</code>.
            </li>
            <li>
              Choose Load Temporary Add-on and pick <code>rpc-devtools-1.0.0-firefox.zip</code>.
            </li>
          </ol>
          <div className="ctas">
            <a className="btn primary" href={downloadUrl}>
              Download
            </a>
          </div>
        </div>
        <div className="privacy">
          <h3>What it can see</h3>
          <span className="perm">&quot;devtools_page&quot;: &quot;devtools.html&quot;</span>
          <p>That line in the manifest is all it asks for. It has no host permissions, no content scripts and no telemetry.</p>
          <p>It reads requests only while its DevTools window is open, and nothing leaves your browser.</p>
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
