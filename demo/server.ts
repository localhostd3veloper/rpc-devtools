import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createDemoRpcHandler } from '../site/lib/demo-rpc/handle-request.ts';
import { DEMO_RPC_BASE } from '../site/lib/demo-rpc/paths.ts';
import { appRouter } from '../site/lib/demo-rpc/trpc-router.ts';

const port = Number(process.env.PORT ?? 5180);
const handleDemoRpcRequest = createDemoRpcHandler({ trpcRouter: appRouter });

function toFetchRequest(req: IncomingMessage) {
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  return new Request(new URL(req.url ?? '/', `http://${req.headers.host}`), {
    method: req.method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as ReadableStream<Uint8Array>) : undefined,
    duplex: 'half',
  } as RequestInit);
}

async function forwardToDemoRpc(req: IncomingMessage, res: ServerResponse) {
  const response = await handleDemoRpcRequest(toFetchRequest(req));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  const reader = response.body?.getReader();
  for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) res.write(read.value);
  res.end();
}

const server = await createServer({
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: { port, strictPort: true, fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  plugins: [
    {
      name: 'rpc-demo-api',
      configureServer(vite) {
        vite.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
          if (req.url?.startsWith(`${DEMO_RPC_BASE}/`)) return void forwardToDemoRpc(req, res).catch(next);
          next();
        });
      },
    },
  ],
});
await server.listen();
console.log(`RPC Devtools demo on http://localhost:${port}`);
console.log('Open DevTools, pick the RPC tab, then press "Run every request".');
