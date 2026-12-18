import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonLink = cva(
  'inline-flex h-11.5 items-center rounded-lg border px-5.5 text-[15px] font-semibold whitespace-nowrap no-underline transition-[transform,background-color,border-color] duration-150 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-signal motion-reduce:transition-none',
  {
    variants: {
      tone: {
        primary: 'border-signal bg-signal text-ink hover:border-signal-hover hover:bg-signal-hover',
        quiet: 'border-line text-bone hover:border-ash',
      },
    },
    defaultVariants: { tone: 'quiet' },
  },
);

export function ButtonLink({
  href,
  tone,
  className,
  children,
}: { href: string; className?: string; children: React.ReactNode } & VariantProps<typeof buttonLink>) {
  return (
    <a href={href} className={cn(buttonLink({ tone }), className)}>
      {children}
    </a>
  );
}
