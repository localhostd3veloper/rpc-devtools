import { Code, ConnectError, createClient } from '@connectrpc/connect';
import { createConnectTransport, createGrpcWebTransport } from '@connectrpc/connect-web';
import { createTRPCClient, httpBatchLink, httpBatchStreamLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import { UserService } from '@/lib/demo-rpc/demo_pb';
import { DEMO_RPC_BASE, DEMO_TRPC_ENDPOINT } from '@/lib/demo-rpc/paths';
import type { LandingRouter } from '@/lib/demo-rpc/trpc-router';
import type { DemoCallId } from './demo-call-catalog';

const MISSING_USER_ID = 0;

const trpcLinkOptions = { url: DEMO_TRPC_ENDPOINT, transformer: superjson };
const trpcBatch = createTRPCClient<LandingRouter>({ links: [httpBatchLink(trpcLinkOptions)] });
const trpcStream = createTRPCClient<LandingRouter>({ links: [httpBatchStreamLink(trpcLinkOptions)] });
const connectBinary = createClient(UserService, createConnectTransport({ baseUrl: DEMO_RPC_BASE, useBinaryFormat: true }));
const grpcWeb = createClient(UserService, createGrpcWebTransport({ baseUrl: DEMO_RPC_BASE }));

const senders: Record<DemoCallId, () => Promise<unknown>> = {
  'trpc-batch': () => Promise.all([trpcBatch.health.query(), trpcBatch.user.byId.query({ id: 1 }), trpcBatch.team.list.query()]),
  'trpc-stream': () => Promise.all([trpcStream.team.report.query(), trpcStream.user.byId.query({ id: 2 })]),
  'connect-binary': () => connectBinary.getUser({ id: 7 }),
  'grpc-web-error': () => grpcWeb.getUser({ id: MISSING_USER_ID }),
};

export const sendDemoCall = (id: DemoCallId) => senders[id]();

export function errorCodeOf(error: unknown) {
  if (error instanceof TRPCClientError) return String(error.data?.code ?? 'TRPC_ERROR');
  if (error instanceof ConnectError) return Code[error.code];
  return 'Network error';
}
