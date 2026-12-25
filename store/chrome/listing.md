# Chrome Web Store listing

Upload `.output/rpc-devtools-<version>-chrome.zip` from `pnpm zip`. The summary under the name comes from the manifest description: "Decode tRPC, gRPC-web and Connect calls in DevTools. Batches split per procedure, superjson unwrapped, protobuf read with no schema.".

## Store listing tab

- Category: Developer Tools
- Language: English
- Store icon: `public/icon/128.png` (96 px artwork, 16 px transparent padding)
- Screenshots, in this order: `1-trpc-batch.png`, `2-connect-inferred.png`, `3-connect-schema.png`, `4-grpc-web-error.png`, `5-trpc-error-light.png` (all 1280×800)
- Small promo tile: `promo-small-440x280.png`
- Marquee promo tile: `promo-marquee-1400x560.png`
- Homepage URL: https://rpc-devtools.pages.dev
- Support URL: https://github.com/localhostd3veloper/rpc-devtools/issues

Description (the field is plain text, so paste it as is):

```text
RPC Devtools adds an RPC tab to DevTools that decodes the tRPC, gRPC-web and Connect calls made by the page you are inspecting.

The Network tab shows a tRPC batch as one request with a percent-encoded URL, and a gRPC-web call as binary. The RPC tab gives each call its own row, with its decoded input, output and error.

What it reads
• tRPC v10 and v11: batched and single requests, queries, mutations and error envelopes. Batches split into one row per procedure, and superjson Dates, Maps, Sets and BigInts show as values.
• Connect: unary calls in JSON, binary and GET form, server streams, and errors with their code, message and details.
• gRPC-web: binary, text and JSON modes, unary calls and server streams. A call that fails behind an HTTP 200 shows as an error, with the status from its trailers.

Protobuf with or without a schema
Binary messages are decoded straight from the wire format. Field numbers are exact and types are guessed from the bytes. Add your .proto files or a buf build descriptor set and the same calls show field names, enums and timestamps. Standard google.rpc error details are named out of the box.

Working with a call
• Copy it as cURL, as JSON, or as a short summary to paste into an AI chat or an issue.
• Passwords, tokens, cookies and JWT-shaped values stay masked until you choose to show them, in copies too.
• Pin a call to compare it with another.
• Open a HAR file to read calls recorded earlier, or save the calls you captured to one.
• Send a call again from the page, or change its input first.
• A Waterfall column puts every call on one time axis, so you can see which calls ran in parallel and which waited.
• Filter by procedure, protocol or status. The theme follows DevTools, or you can pick light or dark.

Limits
• DevTools hands requests to extensions only once they finish. Turn on Live for a site to see streamed tRPC batches (httpBatchStreamLink), tRPC subscriptions over SSE or WebSockets, and Connect and gRPC-web server streams as each result arrives. Streams sent through XMLHttpRequest, as Google's grpc-web client does, still appear at the end.

Privacy
Captured requests never leave the browser. Site access is optional and asked for one site at a time: buf.build when you fetch a schema from the Buf Schema Registry, which receives the module name and your token if you give one, and the site you are inspecting when you turn on Live. Live runs a script only on the sites you allowed and passes tRPC stream responses, Connect streams, gRPC-web calls, and the events and messages of streams and sockets it recognises as tRPC, only to the panel open on that tab.

Docs: https://rpc-devtools.pages.dev/docs
Source, MIT licensed: https://github.com/localhostd3veloper/rpc-devtools
```

## Privacy practices tab

Single purpose:

```text
Shows the tRPC, gRPC-web and Connect calls made by the inspected page in a DevTools panel, decoded into readable inputs, outputs and errors.
```

- Permission justification for `scripting`:

```text
Used only for Live capture. When the user turns on Live in the panel and grants access to the inspected site, the extension registers a script for that one site that wraps fetch, EventSource and WebSocket and reads tRPC streaming responses, Connect streams, gRPC-web calls, subscription events and socket messages as they arrive, so the panel can show each result before the request finishes. Other requests, event streams and sockets are never passed on. Nothing is injected into a site the user has not granted.
```

- Permission justification for the optional host permission `*://*/*`:

```text
Never requested as a whole. When the user turns on Live, the panel asks for access to the one site being inspected, such as http://localhost/*. The access lets the extension run its Live capture script on that site. Turning Live off gives the access back.
```

- Permission justification for the optional host permission `https://buf.build/*`:

```text
Requested only when the user fetches a protobuf schema from the Buf Schema Registry. The panel calls buf.build's FileDescriptorSetService with the module name the user typed, and a token for private modules if the user gives one, to decode binary gRPC-web and Connect calls with field names. buf.build does not allow cross-origin requests, so the panel needs host access to read the answer.
```
- Remote code: "No, I am not using remote code". All code ships in the package. The protobufjs code generator, which builds functions from strings, is replaced at build time with a stub (see `wxt.config.ts`).
- Data usage: captured requests are decoded inside the panel and never leave the browser. A Buf Schema Registry token the user pastes is sent to buf.build for that one request and not stored, so tick "Authentication information" to be safe, and nothing else. Tick all three certifications.
- Privacy policy URL: https://rpc-devtools.pages.dev/docs/privacy

## Distribution tab

- Payments: free
- Visibility: public
- Regions: all regions
