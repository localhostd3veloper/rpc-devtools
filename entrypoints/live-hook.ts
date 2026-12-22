import { hookEventSource } from '@/lib/page-hooks/event-source';
import { hookFetch } from '@/lib/page-hooks/fetch';
import { idSource, postToRelay } from '@/lib/page-hooks/post';
import { hookWebSocket } from '@/lib/page-hooks/web-socket';

type Hooked = Window & { rpcDevtoolsHooked?: boolean };

export default defineUnlistedScript(() => {
  const page = window as Hooked;
  if (page.rpcDevtoolsHooked) return;
  page.rpcDevtoolsHooked = true;

  const nextId = idSource();
  hookFetch(postToRelay, nextId);
  hookEventSource(postToRelay, nextId);
  hookWebSocket(postToRelay, nextId);
});
