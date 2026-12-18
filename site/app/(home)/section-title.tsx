import { cn } from '@/lib/cn';

export function SectionTitle({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h2 className={cn('text-section font-bold tracking-section text-balance', className)}>{children}</h2>;
}
