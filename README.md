# RPC Devtools

A browser extension that decodes tRPC traffic in a DevTools panel, with no npm package and no change to your code. gRPC-web and Connect support is on the way to v1.0.

It is not released yet. Right now it splits batched tRPC v11 requests into one row per procedure and shows each call's input, output or error.

## Privacy

Everything stays in your browser. The extension asks only for `devtools_page`: it has no host permissions, no content scripts and no telemetry.

## Development

```sh
pnpm install
pnpm dev           # opens Chrome with the extension loaded
pnpm test          # decoder tests against recorded fixtures
pnpm record:trpc   # re-record fixtures from a local tRPC server
```

Open DevTools on any page that uses tRPC and pick the RPC tab.

## License

MIT
