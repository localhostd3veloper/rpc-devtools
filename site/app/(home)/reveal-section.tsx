'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { EASE_OUT_EXPO } from './motion-tokens';

export function RevealSection({ id, className, children }: { id?: string; className?: string; children: React.ReactNode }) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
      className={cn('mx-auto mt-24 w-full max-w-page px-6 md:mt-40', className)}
    >
      {children}
    </motion.section>
  );
}
