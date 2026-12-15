type Kind = 'number' | 'string' | 'muted';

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

export function FieldTable() {
  return (
    <table className="fields">
      <caption className="sr-only">The same GetUser response, read from the wire without a schema and with demo.proto added</caption>
      <thead>
        <tr>
          <th scope="col">
            No schema <span className="tag">inferred</span>
          </th>
          <th scope="col">With demo.proto</th>
        </tr>
      </thead>
      <tbody>
        {fields.map((field) => (
          <tr key={field.wire}>
            <td>
              <span className="k">{field.wire}:</span> <span className={field.kind}>{field.inferred}</span>
            </td>
            <td>
              <span className="k">{field.name}:</span> <span className={field.kind}>{field.schema}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
