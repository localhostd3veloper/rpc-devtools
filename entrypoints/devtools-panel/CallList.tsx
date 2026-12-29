import type { Column } from '@/lib/columns';
import { CallRow } from './CallRow';
import type { Row } from './rows';
import { useColumns } from './use-columns';
import { layoutOf, showGuides } from './waterfall-layout';
import { WaterfallHead } from './WaterfallHead';

const HEADER: Record<Column, string> = { status: 'Status', type: 'Type', batch: 'Batch', time: 'Time', waterfall: 'Waterfall' };

type Props = {
  rows: Row[];
  listWidth: number;
  columns: readonly Column[];
  selectedId?: number;
  pinnedId?: number;
  menuId?: number;
  big: boolean;
  reveal: boolean;
  onSelect: (id: number) => void;
};

export function CallList({ rows, listWidth, columns, selectedId, pinnedId, menuId, big, reveal, onSelect }: Props) {
  const { tableRef, style, handleProps } = useColumns(listWidth, columns);
  const showWaterfall = columns.includes('waterfall');
  const layout = showWaterfall ? layoutOf(rows) : undefined;
  const headers = ['Name', ...columns.map((column) => HEADER[column])];
  return (
    <table
      ref={tableRef}
      style={{ ...style, ...layout?.gridStyle }}
      className={big ? 'big' : undefined}
      onMouseLeave={() => showGuides(tableRef.current, undefined)}
    >
      <colgroup>
        <col />
        {columns.map((column) => (
          <col key={column} className={`w-${column}`} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {headers.filter((label) => label !== HEADER.waterfall).map((label, i) => (
            <th key={label} className={label === 'Time' ? 'num' : undefined}>
              {label}
              {headers[i + 1] && (
                <span
                  className="col-handle"
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize the ${label} and ${headers[i + 1]} columns`}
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
            columns={columns}
            bar={layout?.bars.get(row.id)}
            selected={row.id === selectedId}
            pinned={row.id === pinnedId}
            hasMenu={row.id === menuId}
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
