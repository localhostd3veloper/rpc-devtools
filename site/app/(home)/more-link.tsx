import Link from 'next/link';
import { cn } from '@/lib/cn';

export function MoreLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn('inline-block font-semibold underline decoration-1 underline-offset-5 hover:decoration-2', className)}>
      {children}
    </Link>
  );
}
