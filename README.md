# RPC Devtools

A browser extension that decodes tRPC, gRPC-web and Connect traffic in a DevTools panel, with no npm package and no change to your code.

It is not released yet. Right now it:

- splits batched tRPC v11 requests into one row per procedure and shows each call's input, output or error, with superjson values unwrapped
- shows gRPC-web calls (binary, text and JSON modes) and Connect calls (unary JSON, binary and GET, and server streams once they finish) with their service, method, status, error details and messages. Protobuf messages are decoded without a schema: field numbers are real, and the guessed types are labelled "inferred".

## Privacy

Everything stays in your browser. The extension asks only for `devtools_page`: it has no host permissions, no content scripts and no telemetry.

## Development

```sh
pnpm install
pnpm dev               # opens Chrome with the extension loaded
pnpm test              # decoder tests against recorded fixtures
pnpm record:trpc       # re-record fixtures from a local tRPC server
pnpm record:proto      # re-record gRPC-web and Connect fixtures from a local Connect server
```

Open DevTools on any page that uses tRPC, gRPC-web or Connect and pick the RPC tab.

## License

MIT
