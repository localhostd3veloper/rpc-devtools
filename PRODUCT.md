# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Web developers debugging a front end that talks to its backend over tRPC v11, gRPC-web or Connect. They work in Chrome (Edge and Firefox builds exist but are untested by hand) with DevTools open, and today the Network tab shows them one opaque batched URL such as `/api/trpc/health,user.byId,team.list?batch=1&input=…`, a superjson envelope, or a binary protobuf body. Their job is to see which procedure was called, with what input, and what came back or failed.

## Product Purpose

RPC Devtools adds an RPC tab to DevTools that decodes each call: a tRPC batch becomes one row per procedure, superjson values are unwrapped, gRPC-web and Connect bodies are decoded with or without a schema, and errors read as errors. Source: the "RPC devtools extension roadmap" doc (claude.ai artifact Tqus9y8w9m1ADiBeMWJHqA).

Success, from the roadmap: a fresh install works on the demo with zero setup; then GitHub stars, a merged link from the tRPC docs, how the schemaless-protobuf write-up performs, and weekly active users. Kill criteria: under 200 weekly users and no docs link three months after v1.0 means stopping at v1.x maintenance.

## Positioning

Zero config: no npm package, no client hook, no code change. The existing tRPC extension (tRPC Client Devtools, last updated October 2022) needs a link package in the client config, and the gRPC-web extensions need interceptors registered. RPC Devtools covers tRPC, gRPC-web and Connect in one panel from v1.0, and decodes protobuf without a `.proto` file, labelling those fields "inferred". The roadmap's v1.0 launch hook is "Debug tRPC and gRPC without changing your code", shown as the raw Network tab next to the panel.

## Operating Context

The panel lives inside browser DevTools beside Elements, Console and Network, and follows the DevTools light or dark theme. It reads requests through `chrome.devtools.network`, so it only sees calls made while DevTools is open and only once they finish, except on sites where the user turned on Live, where streamed tRPC batches, tRPC subscriptions, Connect streams and gRPC-web calls are read in the page as they arrive. HAR files from bug reports can be opened in it. Browsers cannot speak native gRPC, so "gRPC" in the browser means gRPC-web or Connect.

## Capabilities and Constraints

- v1.0 (released 15 Dec 2026): tRPC v11 batched, single and streamed links; superjson; Connect unary JSON, binary and GET, server streams once finished; gRPC-web binary, text and JSON; schemaless protobuf; `.proto` and descriptor-set schemas; `google.rpc` error details; HAR open; pin and diff two calls; copy as AI summary, JSON or cURL; secret masking; Big rows; timing breakdown.
- v2.0.0 (released 15 Dec 2026): send a call again from the page, edit tRPC and Connect JSON inputs before sending, save HAR files, tRPC v10 including its streamed batches, a toolbar that wraps on narrow panels.
- v2.1.0: fetch schemas from the Buf Schema Registry (public modules, or private ones with a token that isn't saved).
- v2.2.0: edit binary gRPC-web and Connect calls before sending; the input is encoded with the loaded schema. Needs a schema for the service.
- v2.3.0: live capture for streamed tRPC batches (`httpBatchStreamLink`, v11 and v10), opt-in per site from the Live button, which also recovers the outputs Chrome drops when the link cancels; calls are captured from the moment DevTools opens, even before the RPC tab is shown; a one-row toolbar with a settings row, a summary bar with call and failure counts, and a Name column that keeps 40% of the list.
- v2.4.0: tRPC subscriptions with Live on, over SSE (`httpSubscriptionLink`, v11) and WebSockets (`wsLink`, v10 and v11): one row per subscription with every event, its arrival time and tracked id, and a status of Open, Ended, Stopped, Closed or an error code; queries and mutations over a WebSocket get their own rows; HAR files keep WebSocket messages both ways; a Waterfall column that puts every call on one time axis, with a ruler, hover guides that show which calls overlapped, and a phase breakdown on hover.
- v2.5.0: with Live on, Connect and gRPC-web server streams sent with `fetch` list each message as it arrives, with a status of Open, Ended, Stopped, Closed or an error code.
- v2.6.0: call details in two panels that scroll separately (input over output, or request over response in Raw), Timing as its own view, Copy and Send as menus and Pin as an icon; a right-click menu on calls (send again, edit and send, copy, pin); Invert for the name filter; Type and Batch columns hide while the list is under 560px; a Turn on Live button where outputs or subscription events are missing.
- v2.6.1: without a schema, a nested message holding only a string in field 1, such as a UUID, decodes as a message and no longer as text.
- Known limits: without Live, `httpBatchStreamLink` outputs are lost when the link cancels its request, SSE subscriptions show no events and WebSocket calls don't appear; gRPC-web and Connect server streams appear only after they finish without Live, and always when sent through XMLHttpRequest, as Google's `grpc-web` client does; no gRPC server reflection over gRPC-web.
- Permissions: `devtools_page` and `scripting` (no install warning). Optional host access, requested one site at a time: `https://buf.build/*` when the user fetches a schema from the Buf Schema Registry, and the inspected site when the user turns on Live, which registers a script in that site's pages that wraps `fetch`, `EventSource` and `WebSocket` and passes on only Connect streams, gRPC-web calls and traffic it recognises as tRPC. No telemetry.
- Planned, not shipped: live capture of XMLHttpRequest gRPC-web streams, mocking, a decoder plugin API (v3), a local native-gRPC companion (v4). Do not present these as available.
- Out of scope by decision: a generic REST inspector, GraphQL, AI explanations of payloads, accounts or a backend, and a React Query view that needs an npm package.

## Brand Commitments

- Name: RPC Devtools.
- Mark: a pixel-stepped `{` beside a smooth `}`, raw bytes next to decoded JSON. Assets in `brand/` and `site/app/icon.svg`.
- Voice: plain and specific, with checkable facts over claims. No em dashes. No Claude co-author lines in commits.

## Evidence on Hand

- Real panel screenshots rendering traffic recorded from `pnpm demo`: `site/public/screenshots/` (tRPC batch, inferred Connect call, gRPC-web NOT_FOUND, Send › Edit on a binary Connect call with `demo/demo.proto` loaded), light and dark, retaken for v2.6.0.
- Recorded fixtures from real tRPC and Connect servers under `fixtures/`.
- Chrome Web Store listing is live: https://chromewebstore.google.com/detail/rpc-devtools/pehgkbgablllgkhhhpccnldejefifpgg. Firefox Add-ons listing is live: https://addons.mozilla.org/firefox/addon/rpc-devtools/. No Edge Add-ons listing yet.
- No user counts, reviews, testimonials or press yet. Do not invent any.

## Product Principles

1. Zero config: works on first install with no package and no code change.
2. Minimal permissions: each version asks for the least it can, and every new permission is explained.
3. One call model: tRPC and gRPC calls share one list, one detail view and one timing view.
4. Honest decoding: anything decoded without a schema is labelled "inferred", never shown as typed.
5. Local only: no data leaves the browser.
