'use client';

import { motion, type Variants } from 'motion/react';
import { cn } from '@/lib/cn';
import { BATCH_SIZE, type Protocol, demoCalls } from './demo-data';
import { EASE_OUT_EXPO } from './motion-tokens';

const PROTOCOL_BADGE: Record<Protocol, string> = {
  tRPC: 'bg-trpc/14 text-trpc',
  Connect: 'bg-connect/14 text-connect',
  'gRPC-web': 'bg-grpc/14 text-grpc',
};

const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_78px_66px] items-center gap-3 px-3 md:grid-cols-[minmax(0,1fr)_82px_70px_52px_46px]';

const ROW_STAGGER_S = 0.08;

const splitFromBatch: Variants = {
  closed: (index: number) => ({ y: `${-index * 100}%` }),
  open: { y: '0%', transition: { duration: 0.6, ease: EASE_OUT_EXPO } },
};

const riseAfterBatch: Variants = {
  closed: { opacity: 0, y: 6 },
  open: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: EASE_OUT_EXPO, delay: 0.35 + (index - BATCH_SIZE) * ROW_STAGGER_S },
  }),
};

export function CallList({ isOpen, selectedIndex, onSelect }: { isOpen: boolean; selectedIndex: number; onSelect: (index: number) => void }) {
  return (
    <div className="relative overflow-hidden border-b border-line md:border-r md:border-b-0">
      <div aria-hidden="true" className={cn(ROW_GRID, 'relative z-20 h-7 bg-head text-xs text-ash')}>
        <span>Name</span>
        <span>Status</span>
        <span>Type</span>
        <span className="hidden md:block">Batch</span>
        <span className="hidden md:block">Time</span>
      </div>
      {demoCalls.map((call, index) => {
        const isSelected = index === selectedIndex;
        const isFailed = call.status !== 'OK';

        return (
          <motion.button
            key={index}
            type="button"
            aria-pressed={isSelected}
            custom={index}
            initial={false}
            animate={isOpen ? 'open' : 'closed'}
            variants={index < BATCH_SIZE ? splitFromBatch : riseAfterBatch}
            onClick={() => onSelect(index)}
            style={{ zIndex: 10 - index }}
            className={cn(
              ROW_GRID,
              'relative h-7.5 w-full cursor-pointer border-b border-rule bg-graphite text-left whitespace-nowrap transition-colors hover:bg-head',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal',
              isFailed && 'bg-row-failed text-fail hover:bg-row-failed',
              isSelected && 'bg-row-picked hover:bg-row-picked',
            )}
          >
            <span className="truncate font-mono text-xs">
              {call.scope}
              {call.leaf}
            </span>
            <span className="truncate">{call.status}</span>
            <span>
              <span className={cn('inline-block rounded px-1.5 py-px text-[11px] font-semibold', PROTOCOL_BADGE[call.protocol])}>{call.protocol}</span>
            </span>
            <span className="hidden text-dim tabular-nums md:block">{call.batch}</span>
            <span className="hidden text-right tabular-nums md:block">{call.time}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
