'use client';

import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/cn';
import type { DemoCall, ValueKind } from './demo-data';
import { EASE_OUT_EXPO } from './motion-tokens';

const VALUE_COLOR: Record<ValueKind, string> = {
  string: 'text-bone',
  number: 'text-signal',
  muted: 'text-ash',
};

const TREE_INDENT_PX = 14;
const LINE_STAGGER_S = 0.035;

const slideIn = {
  initial: { opacity: 0, x: -6 },
  animate: { opacity: 1, x: 0 },
};

export function CallDetail({ call, replayKey }: { call: DemoCall; replayKey: string }) {
  const isFailed = call.status !== 'OK';

  return (
    <div className="min-w-0 overflow-hidden px-4 pb-4">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={replayKey} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
          <motion.div {...slideIn} transition={{ duration: 0.45, ease: EASE_OUT_EXPO }} className="flex flex-col gap-1 pt-3.5">
            <span className="truncate font-mono text-[13px] font-semibold text-bone">
              {call.scope}
              {call.leaf}
            </span>
            <span className="text-xs text-ash">
              <b className={cn('font-semibold text-bone', isFailed && 'text-fail')}>{call.status}</b> {call.meta}
            </span>
          </motion.div>
          <motion.div {...slideIn} transition={{ duration: 0.45, ease: EASE_OUT_EXPO, delay: 0.08 }} className="mt-4 text-xs font-semibold text-ash">
            {call.section}
          </motion.div>
          <div className="mt-1.5 font-mono text-xs leading-[1.75]">
            {call.lines.map((line, index) => (
              <motion.div
                key={index}
                {...slideIn}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO, delay: 0.12 + index * LINE_STAGGER_S }}
                className="truncate"
                style={{ paddingLeft: line.depth * TREE_INDENT_PX }}
              >
                <span className="text-dim">{line.key}:</span> <span className={VALUE_COLOR[line.kind]}>{line.value}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
