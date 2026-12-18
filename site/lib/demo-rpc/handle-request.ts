import { createConnectRouter } from '@connectrpc/connect';
import { universalServerRequestFromFetch, universalServerResponseToFetch } from '@connectrpc/connect/protocol';
import type { AnyTRPCRouter } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { DEMO_RPC_BASE, DEMO_TRPC_ENDPOINT } from './paths.ts';
import { registerUserService } from './user-service.ts';

const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_TRPC_BATCH_SIZE = 4;

const connectRouter = createConnectRouter({ readMaxBytes: MAX_REQUEST_BYTES });
registerUserService(connectRouter);

const connectHandlers = new Map(connectRouter.handlers.map((handler) => [`${DEMO_RPC_BASE}${handler.requestPath}`, handler]));

const isTooLarge = (request: Request) => Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES;

export function createDemoRpcHandler({ trpcRouter }: { trpcRouter: AnyTRPCRouter }) {
  return async function handleDemoRpcRequest(request: Request) {
    if (isTooLarge(request)) return new Response('Request too large', { status: 413 });

    const { pathname } = new URL(request.url);
    if (pathname.startsWith(`${DEMO_TRPC_ENDPOINT}/`)) {
      return fetchRequestHandler({ endpoint: DEMO_TRPC_ENDPOINT, req: request, router: trpcRouter, maxBatchSize: MAX_TRPC_BATCH_SIZE });
    }

    const handler = connectHandlers.get(pathname);
    if (!handler) return new Response('Not found', { status: 404 });
    if (!handler.allowedMethods.includes(request.method)) {
      return new Response('Method not allowed', { status: 405, headers: { Allow: handler.allowedMethods.join(', ') } });
    }

    const response = await handler(universalServerRequestFromFetch(request, {}));
    return universalServerResponseToFetch(response);
  };
}
