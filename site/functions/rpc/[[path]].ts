import { createDemoRpcHandler } from '../../lib/demo-rpc/handle-request.ts';
import { landingRouter } from '../../lib/demo-rpc/trpc-router.ts';

const handleDemoRpcRequest = createDemoRpcHandler({ trpcRouter: landingRouter });

export const onRequest = ({ request }: { request: Request }) => handleDemoRpcRequest(request);
