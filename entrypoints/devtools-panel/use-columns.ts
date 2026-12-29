import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { COLUMNS, DEFAULT_WIDTHS, fitColumns, readWidths, resizeColumns, type Column, type Widths } from '@/lib/columns';

const WIDTHS_KEY = 'rpc-devtools:columns';
const KEY_STEP_PX = 8;

type Drag = { border: number; x: number; start: Widths; next: Widths };

export const widthVars = (w: Widths) => Object.fromEntries(COLUMNS.map((c) => [`--w-${c}`, `${w[c]}px`])) as CSSProperties;

export function useColumns(listWidth: number, shown: readonly Column[]) {
  const [widths, setWidths] = useState(() => readWidths(localStorage.getItem(WIDTHS_KEY)));
  const tableRef = useRef<HTMLTableElement>(null);
  const drag = useRef<Drag>(undefined);
  const fitted = fitColumns(widths, listWidth, shown);

  const commit = (next: Widths) => {
    setWidths(next);
    localStorage.setItem(WIDTHS_KEY, JSON.stringify(next));
  };

  const onPointerMove = (e: PointerEvent<HTMLSpanElement>) => {
    const current = drag.current;
    if (!current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    current.next = fitColumns(resizeColumns(current.start, current.border, e.clientX - current.x, shown), listWidth, shown);
    for (const [name, value] of Object.entries(widthVars(current.next))) tableRef.current?.style.setProperty(name, value);
  };

  const onPointerUp = () => {
    if (drag.current) commit(drag.current.next);
    drag.current = undefined;
  };

  const handleProps = (border: number) => ({
    onPointerDown: (e: PointerEvent<HTMLSpanElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { border, x: e.clientX, start: fitted, next: fitted };
    },
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
    onDoubleClick: () => commit(DEFAULT_WIDTHS),
    onKeyDown: (e: KeyboardEvent) => {
      const step = { ArrowLeft: -KEY_STEP_PX, ArrowRight: KEY_STEP_PX }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      commit(fitColumns(resizeColumns(fitted, border, step, shown), listWidth, shown));
    },
  });

  return { tableRef, style: widthVars(fitted), handleProps };
}
