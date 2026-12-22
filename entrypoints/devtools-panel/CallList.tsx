import { CallRow } from './CallRow';
import type { Row } from './rows';
import { useColumns } from './use-columns';

const HEADERS = ['Name', 'Status', 'Type', 'Batch', 'Time'];

type Props = {
  rows: Row[];
  listWidth: number;
  selectedId?: number;
  pinnedId?: number;
  big: boolean;
  reveal: boolean;
  onSelect: (id: number) => void;
};

export function CallList({ rows, listWidth, selectedId, pinnedId, big, reveal, onSelect }: Props) {
  const { tableRef, style, handleProps } = useColumns(listWidth);
  return (
    <table ref={tableRef} style={style} className={big ? 'big' : undefined}>
      <colgroup>
        <col />
        <col className="w-status" />
        <col className="w-type" />
        <col className="w-batch" />
        <col className="w-time" />
      </colgroup>
      <thead>
        <tr>
          {HEADERS.map((label, i) => (
            <th key={label} className={i === HEADERS.length - 1 ? 'num' : undefined}>
              {label}
              {i < HEADERS.length - 1 && (
                <span
                  className="col-handle"
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize the ${label} and ${HEADERS[i + 1]} columns`}
                  title="Drag to resize, double-click to reset"
                  tabIndex={0}
                  {...handleProps(i)}
                />
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <CallRow key={row.id} row={row} selected={row.id === selectedId} pinned={row.id === pinnedId} big={big} reveal={reveal} onSelect={() => onSelect(row.id)} />
        ))}
      </tbody>
    </table>
  );
}
