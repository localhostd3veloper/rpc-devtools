import { COLUMNS, WITHOUT_WATERFALL } from '@/lib/columns';
import { CallRow } from './CallRow';
import type { Row } from './rows';
import { useColumns } from './use-columns';
import { layoutOf, showGuides } from './waterfall-layout';
import { WaterfallHead } from './WaterfallHead';

const HEADERS = ['Name', 'Status', 'Type', 'Batch', 'Time'];

type Props = {
  rows: Row[];
  listWidth: number;
  showWaterfall: boolean;
  selectedId?: number;
  pinnedId?: number;
  big: boolean;
  reveal: boolean;
  onSelect: (id: number) => void;
};

export function CallList({ rows, listWidth, showWaterfall, selectedId, pinnedId, big, reveal, onSelect }: Props) {
  const { tableRef, style, handleProps } = useColumns(listWidth, showWaterfall ? COLUMNS : WITHOUT_WATERFALL);
  const layout = showWaterfall ? layoutOf(rows) : undefined;
  const nextHeader = (i: number) => HEADERS[i + 1] ?? (showWaterfall ? 'Waterfall' : undefined);
  return (
    <table
      ref={tableRef}
      style={{ ...style, ...layout?.gridStyle }}
      className={big ? 'big' : undefined}
      onMouseLeave={() => showGuides(tableRef.current, undefined)}
    >
      <colgroup>
        <col />
        <col className="w-status" />
        <col className="w-type" />
        <col className="w-batch" />
        <col className="w-time" />
        {showWaterfall && <col className="w-waterfall" />}
      </colgroup>
      <thead>
        <tr>
          {HEADERS.map((label, i) => (
            <th key={label} className={label === 'Time' ? 'num' : undefined}>
              {label}
              {nextHeader(i) && (
                <span
                  className="col-handle"
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize the ${label} and ${nextHeader(i)} columns`}
                  title="Drag to resize, double-click to reset"
                  tabIndex={0}
                  {...handleProps(i)}
                />
              )}
            </th>
          ))}
          {showWaterfall && <WaterfallHead layout={layout} />}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <CallRow
            key={row.id}
            row={row}
            showWaterfall={showWaterfall}
            bar={layout?.bars.get(row.id)}
            selected={row.id === selectedId}
            pinned={row.id === pinnedId}
            big={big}
            reveal={reveal}
            onSelect={() => onSelect(row.id)}
            onHover={() => showGuides(tableRef.current, layout?.bars.get(row.id))}
          />
        ))}
      </tbody>
    </table>
  );
}
