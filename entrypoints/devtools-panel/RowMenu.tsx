import type { Registry } from '@bufbuild/protobuf';
import { Fragment, useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { copyText } from './copy';
import { copyFormats } from './copy-formats';
import { canEdit, canSend, sendFromPage } from './resend';
import type { Row } from './rows';

const EDGE_GAP_PX = 4;

export type MenuPoint = { rowId: number; x: number; y: number };

type Props = {
  row: Row;
  point: MenuPoint;
  reveal: boolean;
  registry: Registry;
  isPinned: boolean;
  onEdit: () => void;
  onPin: () => void;
  onMessage: (message: string) => void;
  onClose: () => void;
};

export function RowMenu({ row, point, reveal, registry, isPinned, onEdit, onPin, onMessage, onClose }: Props) {
  const menuRef = useRef<HTMLDivElement>(null);
  const focusBefore = useRef<Element>(null);
  const close = useRef(onClose);
  close.current = onClose;

  const groups = [
    [
      ...(canSend(row) ? [{ label: 'Send again', onSelect: () => void sendFromPage(row.req, onMessage) }] : []),
      ...(canEdit(row, registry) ? [{ label: 'Edit and send', onSelect: onEdit }] : []),
    ],
    copyFormats(row, reveal).map(({ label, text }) => ({
      label: `Copy ${label}`,
      onSelect: () => {
        if (!copyText(text())) onMessage(`Couldn't copy the ${label}.`);
      },
    })),
    [{ label: isPinned ? 'Unpin' : 'Pin to compare', onSelect: onPin }],
  ].filter((group) => group.length > 0);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(EDGE_GAP_PX, Math.min(point.x, window.innerWidth - width - EDGE_GAP_PX))}px`;
    menu.style.top = `${Math.max(EDGE_GAP_PX, Math.min(point.y, window.innerHeight - height - EDGE_GAP_PX))}px`;
    if (!menu.contains(document.activeElement)) focusBefore.current = document.activeElement;
    menu.focus({ preventScroll: true });
  }, [point]);

  useEffect(() => {
    const dismiss = () => close.current();
    const dismissOutside = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) dismiss();
    };
    window.addEventListener('pointerdown', dismissOutside, true);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismissOutside, true);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, []);

  const closeAndRestoreFocus = () => {
    if (focusBefore.current instanceof HTMLElement) focusBefore.current.focus({ preventScroll: true });
    onClose();
  };

  const moveFocus = (step: number) => {
    const items = [...(menuRef.current?.querySelectorAll('button') ?? [])];
    const at = items.findIndex((item) => item === document.activeElement);
    const next = at === -1 && step < 0 ? items.length - 1 : (at + step + items.length) % items.length;
    items[next]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation();
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        moveFocus(e.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Escape':
      case 'Tab':
        e.preventDefault();
        closeAndRestoreFocus();
    }
  };

  return (
    <div ref={menuRef} className="menu row-menu" role="menu" aria-label="Call actions" tabIndex={-1} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
      {groups.map((group, i) => (
        <Fragment key={group[0]?.label}>
          {i > 0 && <div className="menu-separator" role="separator" />}
          {group.map(({ label, onSelect }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                onSelect();
                closeAndRestoreFocus();
              }}
            >
              {label}
            </button>
          ))}
        </Fragment>
      ))}
    </div>
  );
}
