import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { connectNodeAdapter } from '@connectrpc/connect-node';
import { createHTTPHandler } from '@trpc/server/adapters/standalone';
import { createServer } from 'vite';
import { routes } from './connect-service.ts';
import { appRouter } from './trpc-router.ts';

const port = Number(process.env.PORT ?? 5180);
const trpc = createHTTPHandler({ router: appRouter, basePath: '/api/trpc/' });
const connect = connectNodeAdapter({ routes });

const server = await createServer({
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: { port, strictPort: true, fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  plugins: [
    {
      name: 'rpc-demo-api',
      configureServer(vite) {
        vite.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
          if (req.url?.startsWith('/api/trpc/')) return void trpc(req, res);
          if (req.url?.startsWith('/demo.v1.')) return void connect(req, res);
          next();
        });
      },
    },
  ],
});
await server.listen();
console.log(`RPC Devtools demo on http://localhost:${port}`);
console.log('Open DevTools, pick the RPC tab, then press "Run every request".');
