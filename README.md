# RPC Devtools

A browser extension that decodes tRPC and gRPC-web traffic in a DevTools panel, with no npm package and no change to your code. Connect support is on the way to v1.0.

It is not released yet. Right now it:

- splits batched tRPC v11 requests into one row per procedure and shows each call's input, output or error, with superjson values unwrapped
- shows gRPC-web calls (binary, text and JSON modes) with their service, method, status and message bytes. Protobuf fields are shown as raw bytes until schemaless decoding lands.

## Privacy

Everything stays in your browser. The extension asks only for `devtools_page`: it has no host permissions, no content scripts and no telemetry.

## Development

```sh
pnpm install
pnpm dev               # opens Chrome with the extension loaded
pnpm test              # decoder tests against recorded fixtures
pnpm record:trpc       # re-record fixtures from a local tRPC server
pnpm record:grpc-web   # re-record fixtures from a local Connect server speaking gRPC-web
```

Open DevTools on any page that uses tRPC or gRPC-web and pick the RPC tab.

## License

MIT
