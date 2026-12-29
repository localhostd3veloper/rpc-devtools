import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const KEY_STEP = 0.05;

const clampSplit = (f: number) => Math.min(0.8, Math.max(0.2, f));

type Options = { stacked: boolean; storageKey: string; defaultSplit: number };

export function useSplit<T extends HTMLElement>({ stacked, storageKey, defaultSplit }: Options) {
  const [split, setSplit] = useState(() => clampSplit(Number(localStorage.getItem(storageKey)) || defaultSplit));
  const bodyRef = useRef<T>(null);
  const dragged = useRef(split);

  const commit = (f: number) => {
    const next = clampSplit(f);
    dragged.current = next;
    bodyRef.current?.style.setProperty('--split', String(next));
    setSplit(next);
    localStorage.setItem(storageKey, String(next));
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
    onDoubleClick: () => commit(defaultSplit),
    onKeyDown: (e: KeyboardEvent) => {
      const step = { ArrowLeft: -KEY_STEP, ArrowUp: -KEY_STEP, ArrowRight: KEY_STEP, ArrowDown: KEY_STEP }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      commit(split + step);
    },
  };

  return { split, bodyRef, dividerProps };
}
