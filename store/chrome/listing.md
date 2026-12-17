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
• Filter by procedure, protocol or status. The theme follows DevTools, or you can pick light or dark.

Limits
• Outputs of streamed tRPC batches (httpBatchStreamLink) can't be read, because Chrome drops the body when the link cancels its request. Use httpBatchLink while you debug.
• DevTools hands requests to extensions only once they finish, so streams appear at the end. Subscriptions over SSE or WebSockets aren't shown.

Privacy
The extension has no content scripts and reads requests only while its DevTools window is open. Captured requests never leave the browser. The only network access is optional: when you fetch a schema from the Buf Schema Registry, the browser asks for access to buf.build, and the panel sends it the module name and your token, if you give one.

Docs: https://rpc-devtools.pages.dev/docs
Source, MIT licensed: https://github.com/localhostd3veloper/rpc-devtools
```

## Privacy practices tab

Single purpose:

```text
Shows the tRPC, gRPC-web and Connect calls made by the inspected page in a DevTools panel, decoded into readable inputs, outputs and errors.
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
