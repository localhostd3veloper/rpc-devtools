import type { Registry } from '@bufbuild/protobuf';
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Detail } from './Detail';
import { NO_FILTERS, visibleRows, type Filters } from './filters';
import { downloadHar, openHarFile } from './har-files';
import { ListPane } from './ListPane';
import { RowMenu, type MenuPoint } from './RowMenu';
import { redecode } from './rows';
import { Schemas } from './Schemas';
import { Toolbar } from './Toolbar';
import { useCapture } from './use-capture';
import { useMedia } from './use-layout';
import { useLive } from './use-live';
import { useSchemas } from './use-schemas';
import { usePanelSettings } from './use-settings';
import { useSplit } from './use-split';
import type { View } from './views';

const STACK_QUERY = '(max-width: 640px)';

export default function App() {
  const settings = usePanelSettings();
  const schemas = useSchemas();
  const [selectedId, setSelectedId] = useState<number>();
  const [pinnedId, setPinnedId] = useState<number>();
  const [editVersion, setEditVersion] = useState(0);
  const [menuPoint, setMenuPoint] = useState<MenuPoint>();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [view, setView] = useState<View>('decoded');
  const [schemasOpen, setSchemasOpen] = useState(false);
  const [message, setMessage] = useState('');
  const capture = useCapture({ registry: schemas.built.registry, preserve: settings.preserve, onNavigated: () => setSelectedId(undefined) });
  const live = useLive(capture.pageUrl, setMessage);
  const stacked = useMedia(STACK_QUERY);
  const { split, bodyRef, dividerProps } = useSplit<HTMLElement>({ stacked, storageKey: 'rpc-devtools:split', defaultSplit: 0.58 });
  const { rows, setRows } = capture;

  const visible = useMemo(() => visibleRows(rows, filters, settings.showAll), [rows, filters, settings.showAll]);
  const listed = useMemo(() => rows.filter((r) => settings.showAll || r.call), [rows, settings.showAll]);
  const selected = visible.find((r) => r.id === selectedId);
  const pinned = rows.find((r) => r.id === pinnedId);
  const menuRow = visible.find((r) => r.id === menuPoint?.rowId);

  const select = (id: number) => {
    if (id === selectedId) return;
    setSelectedId(id);
    setEditVersion(0);
  };

  const edit = (id: number) => {
    setSelectedId(id);
    setEditVersion(editVersion + 1);
  };

  const togglePin = (id: number) => setPinnedId(pinnedId === id ? undefined : id);

  const clear = () => {
    capture.clear();
    setSelectedId(undefined);
  };

  const openHar = async (file: File | undefined) => {
    if (!file) return;
    const { added, message: opened } = await openHarFile(file, schemas.built.registry);
    setRows((prev) => [...prev, ...added]);
    setMessage(opened);
  };

  const redecodeWith = (registry: Registry | undefined) => {
    if (registry) setRows((prev) => prev.map((row) => redecode(row, registry)));
  };

  const onPanelKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && selectedId !== undefined && !schemasOpen) setSelectedId(undefined);
  };

  return (
    <div className="panel" onKeyDown={onPanelKey}>
      <Toolbar
        hasRows={rows.length > 0}
        onClear={clear}
        onOpenHar={(file) => void openHar(file)}
        onSaveHar={() => setMessage(downloadHar(rows, settings.reveal))}
        filters={filters}
        onFilters={setFilters}
        settings={settings}
        live={live}
        schemaCount={schemas.sources.length}
        onSchemas={() => setSchemasOpen(true)}
      />
      <main ref={bodyRef} className={selected ? 'body' : 'body solo'} data-stacked={stacked || undefined} style={{ '--split': split } as CSSProperties}>
        <ListPane
          listed={listed}
          visible={visible}
          hasRows={rows.length > 0}
          selectedId={selectedId}
          pinnedId={pinnedId}
          menuId={menuRow?.id}
          big={settings.bigRows}
          waterfall={settings.waterfall}
          reveal={settings.reveal}
          message={message}
          onlyFailed={filters.status === 'failed'}
          onSelect={select}
          onOpenMenu={setMenuPoint}
          onDismiss={() => setMessage('')}
          onDropFile={(file) => void openHar(file)}
          onOnlyFailed={(only) => setFilters({ ...filters, status: only ? 'failed' : '' })}
        />
        {selected && (
          <>
            <div
              className="divider"
              role="separator"
              tabIndex={0}
              aria-label="Resize details"
              aria-orientation={stacked ? 'horizontal' : 'vertical'}
              aria-valuemin={20}
              aria-valuemax={80}
              aria-valuenow={Math.round(split * 100)}
              {...dividerProps}
            />
            <section className="detail" aria-label="Call details">
              <Detail
                key={selected.id}
                row={selected}
                reveal={settings.reveal}
                live={live}
                wantedView={view}
                onView={setView}
                onClose={() => setSelectedId(undefined)}
                onSchemas={() => setSchemasOpen(true)}
                pinned={pinned}
                onPin={() => togglePin(selected.id)}
                onShowPinned={() => pinned && select(pinned.id)}
                registry={schemas.built.registry}
                editVersion={editVersion}
              />
            </section>
          </>
        )}
      </main>
      {menuRow && menuPoint && (
        <RowMenu
          row={menuRow}
          point={menuPoint}
          reveal={settings.reveal}
          registry={schemas.built.registry}
          isPinned={menuRow.id === pinnedId}
          onEdit={() => edit(menuRow.id)}
          onPin={() => togglePin(menuRow.id)}
          onMessage={setMessage}
          onClose={() => setMenuPoint(undefined)}
        />
      )}
      <Schemas
        open={schemasOpen}
        sources={schemas.sources}
        services={schemas.built.services}
        error={schemas.error}
        onAdd={(added) => redecodeWith(schemas.add(added))}
        onRemove={(name) => redecodeWith(schemas.remove(name))}
        onClose={() => {
          setSchemasOpen(false);
          schemas.clearError();
        }}
      />
    </div>
  );
}
