'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { motion } from 'motion/react';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import { SNAP_SPRING } from './motion-tokens';

const segment = cva(
  'relative cursor-pointer rounded-md font-medium text-dim transition-colors hover:text-bone focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal motion-reduce:transition-none',
  {
    variants: {
      size: {
        sm: 'px-3 py-1 text-[13px]',
        md: 'px-4 py-1.5 text-sm',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

type Option<Value extends string> = { value: Value; label: string; tabId?: string };

export function Segmented<Value extends string>({
  label,
  options,
  value,
  onChange,
  controls,
  size,
  className,
}: {
  label: string;
  options: Option<Value>[];
  value: Value;
  onChange: (next: Value) => void;
  controls?: string;
  className?: string;
} & VariantProps<typeof segment>) {
  const indicatorId = useId();

  return (
    <div role="tablist" aria-label={label} className={cn('inline-flex gap-0.5 rounded-lg border border-line p-0.5', className)}>
      {options.map((option) => {
        const isSelected = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            id={option.tabId}
            aria-selected={isSelected}
            aria-controls={controls}
            onClick={() => onChange(option.value)}
            className={cn(segment({ size }), isSelected && 'text-signal hover:text-signal')}
          >
            {isSelected && <motion.span layoutId={indicatorId} transition={SNAP_SPRING} className="absolute inset-0 rounded-md bg-signal/14" />}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
