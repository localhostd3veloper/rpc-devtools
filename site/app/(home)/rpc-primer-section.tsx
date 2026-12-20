import { MoreLink } from './more-link';
import { RevealSection } from './reveal-section';
import { SectionTitle } from './section-title';

export function RpcPrimerSection() {
  return (
    <RevealSection className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div>
        <SectionTitle>New to RPC?</SectionTitle>
        <p className="mt-4 max-w-copy text-pretty text-dim">
          RPC lets your frontend call a function that runs on the server. tRPC, gRPC-web and Connect all do this, and each puts a different
          request on the wire.
        </p>
        <p className="mt-4 max-w-copy text-pretty text-dim">The primer explains how they differ from REST and from each other, and when to pick which.</p>
        <MoreLink href="/blog/what-is-rpc" className="mt-5">
          What is RPC?
        </MoreLink>
      </div>
      <a href="/blog/what-is-rpc" aria-label="Read What is RPC?">
        <img
          src="/blog/what-is-rpc/four-wires.png"
          alt="The same call to fetch user 42 as tRPC, Connect, gRPC-web and gRPC requests"
          width={2400}
          height={1200}
          className="w-full rounded-card border border-line"
        />
      </a>
    </RevealSection>
  );
}
