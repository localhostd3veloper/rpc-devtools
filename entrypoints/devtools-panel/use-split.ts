import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const SPLIT_KEY = 'rpc-devtools:split';
const DEFAULT_SPLIT = 0.58;
const KEY_STEP = 0.05;

const clampSplit = (f: number) => Math.min(0.8, Math.max(0.2, f));

export function useSplit(stacked: boolean) {
  const [split, setSplit] = useState(() => clampSplit(Number(localStorage.getItem(SPLIT_KEY)) || DEFAULT_SPLIT));
  const bodyRef = useRef<HTMLElement>(null);
  const dragged = useRef(split);

  const commit = (f: number) => {
    const next = clampSplit(f);
    dragged.current = next;
    bodyRef.current?.style.setProperty('--split', String(next));
    setSplit(next);
    localStorage.setItem(SPLIT_KEY, String(next));
  };

  const dividerProps = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => e.currentTarget.setPointerCapture(e.pointerId),
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId) || !bodyRef.current) return;
      const rect = bodyRef.current.getBoundingClientRect();
      const f = clampSplit(stacked ? (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width);
      dragged.current = f;
      bodyRef.current.style.setProperty('--split', String(f));
    },
    onPointerUp: () => commit(dragged.current),
    onDoubleClick: () => commit(DEFAULT_SPLIT),
    onKeyDown: (e: KeyboardEvent) => {
      const step = { ArrowLeft: -KEY_STEP, ArrowUp: -KEY_STEP, ArrowRight: KEY_STEP, ArrowDown: KEY_STEP }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      commit(split + step);
    },
  };

  return { split, bodyRef, dividerProps };
}
