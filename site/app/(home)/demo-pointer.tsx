'use client';

import { motion } from 'motion/react';
import { EASE_OUT_EXPO } from './motion-tokens';

const POINTER_DELAY_S = 0.45;
const POINTER_DURATION_S = 1.5;

const pointerPath = {
  waiting: { opacity: 0, x: -240, y: 170, scale: 1 },
  clicking: {
    opacity: [0, 1, 1, 1, 0],
    x: [-240, 0, 0, 0, 2],
    y: [170, 0, 0, 0, 4],
    scale: [1, 1, 0.84, 1, 1],
    transition: { duration: POINTER_DURATION_S, delay: POINTER_DELAY_S, times: [0, 0.6, 0.72, 0.82, 1], ease: EASE_OUT_EXPO },
  },
};

export function DemoPointer({ isPlaying, onClicked }: { isPlaying: boolean; onClicked: () => void }) {
  return (
    <motion.svg
      aria-hidden="true"
      width="18"
      height="22"
      viewBox="0 0 18 22"
      initial="waiting"
      animate={isPlaying ? 'clicking' : 'waiting'}
      variants={pointerPath}
      onAnimationComplete={(definition) => definition === 'clicking' && onClicked()}
      className="pointer-events-none absolute top-[52%] left-[58%] drop-shadow-[0_2px_3px_rgb(0_0_0/0.5)]"
    >
      <path d="M1.5 1.5v16.2l4.3-4.1 2.9 6.6 3-1.3-2.9-6.5 6-.4z" fill="#ECE9E2" stroke="#0E0F11" strokeWidth="1.5" strokeLinejoin="round" />
    </motion.svg>
  );
}
