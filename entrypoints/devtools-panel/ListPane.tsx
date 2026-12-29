import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import { visibleColumns } from '@/lib/columns';
import { CallList } from './CallList';
import type { MenuPoint } from './RowMenu';
import type { Row } from './rows';
import { Summary } from './Summary';
import { useWidth } from './use-layout';

const KEY_STEP: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

type Props = {
  listed: Row[];
  visible: Row[];
  hasRows: boolean;
  selectedId?: number;
  pinnedId?: number;
  menuId?: number;
  big: boolean;
  waterfall: boolean;
  reveal: boolean;
  message: string;
  onlyFailed: boolean;
  onSelect: (id: number) => void;
  onOpenMenu: (point: MenuPoint) => void;
  onDismiss: () => void;
  onDropFile: (file: File | undefined) => void;
  onOnlyFailed: (only: boolean) => void;
};

function Empty({ hasRows }: { hasRows: boolean }) {
  return (
    <div className="empty">
      <h1>{hasRows ? 'No matching calls' : 'No RPC calls yet'}</h1>
      <p>
        {hasRows
          ? 'Nothing matches the current filter.'
          : 'tRPC, gRPC-web and Connect calls from this tab appear here when they finish. Reload the page to capture calls made before DevTools opened, or drop a HAR file here to read one someone sent you.'}
      </p>
    </div>
  );
}

export function ListPane({ listed, visible, hasRows, selectedId, pinnedId, menuId, big, waterfall, reveal, message, onlyFailed, onSelect, onOpenMenu, onDismiss, onDropFile, onOnlyFailed }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const listWidth = useWidth(listRef);

  useEffect(() => {
    if (selectedId === undefined) return;
    listRef.current?.querySelector(`[data-id="${selectedId}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const onListKey = (e: KeyboardEvent) => {
    const step = KEY_STEP[e.key];
    if (!step || !visible.length) return;
    e.preventDefault();
    const at = visible.findIndex((r) => r.id === selectedId);
    const next = visible[Math.min(Math.max(at + step, 0), visible.length - 1)];
    if (next) onSelect(next.id);
  };

  const openMenu = (e: MouseEvent<HTMLDivElement>) => {
    const clicked = (e.target as Element).closest<HTMLElement>('tr[data-id]');
    if (clicked) {
      e.preventDefault();
      onOpenMenu({ rowId: Number(clicked.dataset.id), x: e.clientX, y: e.clientY });
      return;
    }
    const isFromKeyboard = e.target === e.currentTarget && e.button !== 2;
    const selected = isFromKeyboard && e.currentTarget.querySelector(`[data-id="${selectedId}"]`);
    if (!selected || selectedId === undefined) return;
    e.preventDefault();
    const { left, bottom } = selected.getBoundingClientRect();
    onOpenMenu({ rowId: selectedId, x: left, y: bottom });
  };

  return (
    <div className="list-pane">
      <div
        className="list"
        ref={listRef}
        tabIndex={0}
        onKeyDown={onListKey}
        onContextMenu={openMenu}
        aria-label="Captured calls"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onDropFile(e.dataTransfer.files[0]);
        }}
      >
        {message && (
          <p className="list-message" role="status">
            <span>{message}</span>
            <button type="button" className="tool icon close" aria-label="Dismiss" onClick={onDismiss}>
              <X size={14} />
            </button>
          </p>
        )}
        {visible.length ? (
          <CallList rows={visible} listWidth={listWidth} columns={visibleColumns(listWidth, waterfall)} selectedId={selectedId} pinnedId={pinnedId} menuId={menuId} big={big} reveal={reveal} onSelect={onSelect} />
        ) : (
          <Empty hasRows={hasRows} />
        )}
      </div>
      <Summary listed={listed} visible={visible} onlyFailed={onlyFailed} onOnlyFailed={onOnlyFailed} />
    </div>
  );
}
