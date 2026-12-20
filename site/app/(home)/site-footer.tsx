import Link from 'next/link';
import { Mark } from '@/components/mark';
import { repoUrl } from '@/lib/shared';

const FOOT_LINK = 'no-underline transition-colors hover:text-bone';

export function SiteFooter() {
  return (
    <footer className="border-t border-line pt-7 pb-10 text-sm text-dim">
      <div className="mx-auto flex w-full max-w-page flex-wrap items-center justify-between gap-4 px-6">
        <span className="inline-flex items-center gap-2.5">
          <Mark size={18} />
          MIT licensed
        </span>
        <span className="inline-flex items-center gap-6">
          <Link href="/docs" className={FOOT_LINK}>
            Docs
          </Link>
          <Link href="/blog" className={FOOT_LINK}>
            Blog
          </Link>
          <Link href="/changelog" className={FOOT_LINK}>
            Changelog
          </Link>
          <a href={repoUrl} className={FOOT_LINK}>
            GitHub
          </a>
        </span>
      </div>
    </footer>
  );
}
