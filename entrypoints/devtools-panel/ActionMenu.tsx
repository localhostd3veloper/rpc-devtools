import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

const MENU_WIDTH_PX = 120;
const GAP_PX = 2;

type Action = { label: string; title: string; onSelect: () => void };
type Props = { label: ReactNode; title: string; actions: Action[] };

export function ActionMenu({ label, title, actions }: Props) {
  const id = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const placeUnderButton = (e: MouseEvent<HTMLButtonElement>) => {
    const { bottom, left } = e.currentTarget.getBoundingClientRect();
    setPosition({ top: bottom + GAP_PX, left: Math.max(0, Math.min(left, window.innerWidth - MENU_WIDTH_PX)) });
  };

  const keepEscapeInMenu = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && menuRef.current?.matches(':popover-open')) e.stopPropagation();
  };

  return (
    <div onKeyDown={keepEscapeInMenu}>
      <button type="button" className="tool menu-button" title={title} popoverTarget={id} onClick={placeUnderButton}>
        {label}
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      <div ref={menuRef} id={id} popover="auto" className="menu" style={{ ...position, width: MENU_WIDTH_PX }}>
        {actions.map((action) => (
          <button key={action.label} type="button" title={action.title} popoverTarget={id} popoverTargetAction="hide" onClick={action.onSelect}>
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}
