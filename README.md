# RPC Devtools

[![releaseszn](https://releaseszn.com/badge/rpc-devtools.svg)](https://releaseszn.com/p/rpc-devtools?ref=badge)

A DevTools panel that decodes tRPC, gRPC-web and Connect traffic. You don't install an npm package or change your app: open DevTools, pick the RPC tab, and each call shows up with its procedure, input, output and error.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/public/screenshots/trpc-batch-dark.png">
  <img alt="tRPC batch split into rows, with the decoded output of team.list" src="site/public/screenshots/trpc-batch-light.png">
</picture>

## What it decodes

- **tRPC v10 and v11:** batched and single requests from `httpBatchLink` and `httpLink`, streamed batches from `httpBatchStreamLink` (`unstable_httpBatchStreamLink` in v10), subscriptions over WebSockets (`wsLink`) and, in v11, SSE (`httpSubscriptionLink`) with Live on, queries and mutations, FormData and binary inputs sent through `httpLink`, and error envelopes. A batch becomes one row per procedure. superjson values are unwrapped, so Dates, Maps, Sets and BigInts read as values.
- **Connect:** unary calls in JSON, binary and GET form, and server streams, message by message with Live on or in full once they finish. Errors show their code, message and details.
- **gRPC-web:** binary, text and JSON modes, unary calls and server streams. The status and message come from the trailers.
- **Protobuf without a schema:** binary messages are decoded straight from the wire format. Field numbers are real. Types are guessed (string, nested message, packed numbers, bytes and so on), and the panel labels those calls "inferred".
- **Protobuf with a schema:** open **Schemas** and add your `.proto` files, or one descriptor set from `buf build -o schema.binpb` (or `protoc --include_imports --descriptor_set_out`). Calls to those services then show field names, enum names and timestamps, in the same JSON shape Connect's JSON mode uses. Add every file a service imports in one go; the well-known `google/protobuf` types are built in. You can also fetch a module from the Buf Schema Registry by name, such as `buf.build/acme/petapis`, with a token for private modules. Schemas are kept in the panel's local storage. `demo/demo.proto` is the schema for the demo's Connect service.
- **Error details:** gRPC-web `grpc-status-details-bin` and Connect error details are decoded. The standard `google.rpc` types such as `BadRequest`, `ErrorInfo` and `RetryInfo` are named even without a schema.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/public/screenshots/connect-inferred-dark.png">
  <img alt="A binary Connect call decoded without a schema" src="site/public/screenshots/connect-inferred-light.png">
</picture>

## Working with calls

- Filter by procedure name, protocol or status. **Invert** hides the calls that match the name instead.
- A call's input and output sit in two panels that scroll separately. Drag the line between them to resize.
- **Timing** shows queueing, sending, waiting for the server and download.
- **Raw** shows the query string and bodies exactly as captured.
- **Open HAR** (the upload arrow), or dropping a `.har` file on the list, decodes a HAR export from the Network panel or another browser. Calls in a bug report can be read without reproducing them. A schema you have added applies to opened calls too.
- **Save HAR** (the download arrow) writes every captured request to a HAR file that the panel, or the Network panel, can open again. Secrets are masked in the file unless **Show secrets** is ticked.
- **Send › Again** repeats a request from the inspected page, so its cookies apply, and the response lands in the list as a new call. **Send › Edit** lets you change the input of a call before it goes. Binary gRPC-web and Connect calls are re-encoded through the loaded schema. A call taken from a tRPC batch is sent on its own.
- **Live**, in the toolbar, shows each result of a streamed tRPC batch as it arrives, instead of all at once at the end. It also shows tRPC subscriptions over SSE and WebSockets, one row each with every event and the time it arrived, plus queries and mutations sent over a WebSocket. Connect and gRPC-web server streams sent with `fetch`, as connect-web does, list each message the same way. It needs access to the site you are inspecting, which the browser asks for when you turn it on, and it also reads the outputs Chrome drops when `httpBatchStreamLink` cancels its request. See [Live capture](https://rpc-devtools.pages.dev/docs/live-capture).
- Right-click a call in the list to send, edit, copy or pin it without opening its details.
- **Pin** a call, then select another to see what changed between them: each differing field of the input, output or error, listed by path.
- **Copy** gives you a short summary to paste into an AI chat, the decoded call as JSON, or a cURL command that replays the request. Binary bodies are replayed byte for byte.
- Passwords, tokens, cookies, API keys and anything shaped like a JWT or Bearer token are masked until you tick **Show secrets** under Settings (the gear). While they are shown, a **Secrets shown** button stays in the toolbar. Copies are masked too. The masking matches names and token shapes, so it can miss a secret stored under an unusual name. Check a copy before you share it.
- The **Waterfall** column puts every call on one time axis, with a ruler in its header. Hover a call to draw its start and end across every row, so you can see which calls ran in parallel and which waited for it; a subscription marks each event on its bar. Turn it off under Settings. It hides while the list is narrower than 800 pixels.
- **Big rows**, under Settings, adds a second line to each call with its URL, HTTP status, method and server wait, like Big request rows in the Network panel.
- Drag the divider to resize the list and the details. The Name column keeps at least 40% of the list however narrow the panel gets, and the Type and Batch columns hide while the list is narrower than 560 pixels. When DevTools is narrow, the filters move to a second toolbar row and the panel stacks vertically. The panel follows the DevTools light or dark theme.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/public/screenshots/connect-edit-dark.png">
  <img alt="Send › Edit open on a binary Connect call, with field names from the loaded schema" src="site/public/screenshots/connect-edit-light.png">
</picture>

The screenshots show the panel rendering traffic recorded in Chrome from `pnpm demo`. The website and docs live in `site/`, a static Fumadocs site. Run `pnpm install` and `pnpm dev` inside it to work on them.

## Known limits

- **`httpBatchStreamLink` outputs need Live.** The link cancels its request as soon as the last result arrives, and Chrome discards the body of a cancelled request; the Network tab shows these requests as "(canceled)". Without Live the panel lists each procedure with its input and explains the gap. Turn on **Live** for the site to read the outputs as they arrive.
- **gRPC-web and Connect streams need Live to show up early.** DevTools hands a request to extensions only once it is complete. Google's `grpc-web` client sends its calls through XMLHttpRequest, which Live doesn't read, so its streams still appear when they finish.
- **Subscriptions need Live.** Chrome doesn't pass EventSource events or WebSocket messages to extensions. Without Live, an SSE subscription shows its input but no events, and WebSocket calls don't appear unless you open a HAR export, which includes socket messages.
- **Schemas come from files.** gRPC server reflection can't run over gRPC-web, so the panel can't fetch a schema by itself. Proto2 groups and editions-only features are read on a best-effort basis.
- **Lost bodies.** If the page navigates while a request is in flight, Chrome may not keep its body. The panel says so instead of showing an empty view. Turning on Preserve log in the Network tab helps.
- **Browsers.** Tested in Chrome. The same package runs in Edge, and Firefox has its own build, but neither has been tested by hand yet.

## Install

- **Chrome or Edge:** install from the [Chrome Web Store](https://chromewebstore.google.com/detail/rpc-devtools/pehgkbgablllgkhhhpccnldejefifpgg). Edge asks you to allow extensions from other stores first.
- **Firefox 128 or later:** install from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/rpc-devtools/).

## Privacy

Captured requests never leave your browser. The extension asks for `devtools_page` and `scripting`, which Chrome shows no warning for. Host access is optional and asked for one site at a time: `https://buf.build` when you fetch a schema from the Buf Schema Registry, and the site you are inspecting when you turn on **Live**. A registry fetch sends the module name, and your token if you give one, to buf.build; the token isn't saved. Live capture runs a script only on the sites you allowed, and it passes tRPC stream responses, Connect streams, gRPC-web calls, and the events and messages of streams and sockets it recognises as tRPC, only to the panel open on that tab. There is no telemetry.

## Development

```sh
pnpm install
pnpm dev               # opens Chrome with the extension loaded
pnpm demo              # demo page on http://localhost:5180 that sends every supported request type
pnpm test              # decoder tests against recorded fixtures
pnpm record:trpc       # re-record tRPC fixtures from a local tRPC server
pnpm record:proto      # re-record gRPC-web and Connect fixtures from a local Connect server
pnpm record:subscriptions # re-record tRPC SSE and WebSocket fixtures from a local tRPC server
pnpm zip               # Chrome and Edge package
pnpm zip:firefox       # Firefox package and the sources zip Firefox Add-ons asks for
```

All decoders are pure functions in `lib/`, tested against fixtures recorded from real servers. Pushing a `vX.Y.Z` tag that matches `package.json` creates a draft GitHub release with the packages attached. Publishing that draft uploads its Chrome zip to the Chrome Web Store and submits it for review (`scripts/publish-chrome.ts`). Firefox Add-ons is a separate step: run the Firefox Add-ons workflow with the tag (`store/firefox/listing.md`). Both stores reject a version they have already seen, so bump `package.json` before tagging.

## License

MIT
