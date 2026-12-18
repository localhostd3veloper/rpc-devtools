import { cn } from '@/lib/cn';

type Kind = 'number' | 'string' | 'muted';

const VALUE_COLOR: Record<Kind, string> = { number: 'text-signal', string: 'text-dim', muted: 'text-ash' };

const CELL = 'w-1/2 border-x border-line bg-graphite px-3 py-0.75 align-top max-md:break-all md:px-5 md:whitespace-nowrap';

type Field = { wire: string; name: string; inferred: string; schema: string; kind: Kind };

const fields: Field[] = [
  { wire: '#1 varint', name: 'id', inferred: '7', schema: '7', kind: 'number' },
  { wire: '#2 string', name: 'name', inferred: '"Ada Lovelace"', schema: '"Ada Lovelace"', kind: 'string' },
  { wire: '#3 string', name: 'email', inferred: '"ada@example.com"', schema: '"ada@example.com"', kind: 'string' },
  { wire: '#4 string[]', name: 'tags', inferred: '["admin", "math"]', schema: '["admin", "math"]', kind: 'string' },
  { wire: '#5 packed', name: 'scores', inferred: '[3, 1, 4]', schema: '[3, 1, 4]', kind: 'number' },
  { wire: '#6 message', name: 'address', inferred: '{ #1: "London", #2: "W1" }', schema: '{ city: "London", zip: "W1" }', kind: 'string' },
  { wire: '#7 double', name: 'balance', inferred: '12.5', schema: '12.5', kind: 'number' },
  { wire: '#8 varint', name: 'active', inferred: '1', schema: 'true', kind: 'number' },
];

function cellEdges(index: number) {
  const isFirst = index === 0;
  const isLast = index === fields.length - 1;
  return cn(isFirst && 'rounded-t-card border-t pt-4.5', isLast && 'rounded-b-card border-b pb-4.5');
}

export function FieldTable() {
  return (
    <table className="-mx-3 w-[calc(100%+24px)] border-separate border-spacing-x-3 border-spacing-y-0 font-mono text-xs leading-normal md:text-[13px]">
      <caption className="sr-only">The same GetUser response, read from the wire without a schema and with demo.proto added</caption>
      <thead>
        <tr>
          <th scope="col" className="pb-3 text-left font-sans text-sm font-semibold text-bone">
            No schema <span className="ml-2 inline-block rounded-[5px] bg-signal/14 px-2 py-0.5 font-mono text-xs font-medium text-signal">inferred</span>
          </th>
          <th scope="col" className="pb-3 text-left font-sans text-sm font-semibold text-bone">
            With demo.proto
          </th>
        </tr>
      </thead>
      <tbody>
        {fields.map((field, index) => (
          <tr key={field.wire}>
            <td className={cn(CELL, cellEdges(index))}>
              <span className="text-ash">{field.wire}:</span> <span className={VALUE_COLOR[field.kind]}>{field.inferred}</span>
            </td>
            <td className={cn(CELL, cellEdges(index))}>
              <span className="text-bone">{field.name}:</span> <span className={VALUE_COLOR[field.kind]}>{field.schema}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
