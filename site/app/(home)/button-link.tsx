import { cn } from '@/lib/cn';

export function ButtonLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className={cn(
        'inline-flex h-13 items-center rounded-lg bg-bone px-6 text-base font-semibold whitespace-nowrap text-ink no-underline transition-[transform,background-color] duration-150 hover:bg-white active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-signal motion-reduce:transition-none',
        className,
      )}
    >
      {children}
    </a>
  );
}
