const MAX_DEPTH = 32;
const FIELD_1_LENGTH_DELIMITED_TAG = 0x0a;
const PRINTABLE = /^[^\0-\x08\x0e-\x1f\x7f]*$/;

type Field = { number: number; type: string; value: unknown };

class Reader {
  at = 0;
  readonly bytes: Uint8Array;
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }
  get done() {
    return this.at >= this.bytes.length;
  }
  varint(): bigint | null {
    let result = 0n;
    for (let shift = 0n; shift < 70n; shift += 7n) {
      const byte = this.bytes[this.at++];
      if (byte === undefined) return null;
      result |= BigInt(byte & 0x7f) << shift;
      if (!(byte & 0x80)) return result;
    }
    return null;
  }
  take(length: number): Uint8Array | null {
    if (this.at + length > this.bytes.length) return null;
    return this.bytes.subarray(this.at, (this.at += length));
  }
}

const asNumber = (n: bigint) => {
  const signed = n >= 1n << 63n ? n - (1n << 64n) : n;
  return signed >= BigInt(Number.MIN_SAFE_INTEGER) && signed <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(signed) : `${signed}`;
};

const plausible = (n: number) => n === 0 || (Number.isFinite(n) && Math.abs(n) >= 1e-6 && Math.abs(n) < 1e15);

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');

function utf8(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return PRINTABLE.test(text) ? text : null;
  } catch {
    return null;
  }
}

function packedVarints(bytes: Uint8Array): unknown[] | null {
  const reader = new Reader(bytes);
  const values: unknown[] = [];
  while (!reader.done) {
    const v = reader.varint();
    if (v === null) return null;
    values.push(asNumber(v));
  }
  return values;
}

function guessLength(bytes: Uint8Array, depth: number): Pick<Field, 'type' | 'value'> {
  if (bytes.length === 0) return { type: 'string', value: '' };
  const text = utf8(bytes);
  if (text !== null && bytes[0] !== FIELD_1_LENGTH_DELIMITED_TAG) return { type: 'string', value: text };
  const message = depth < MAX_DEPTH ? parseFields(bytes, depth + 1) : null;
  if (message) return { type: 'message', value: toTree(message) };
  if (text !== null) return { type: 'string', value: text };
  const packed = packedVarints(bytes);
  if (packed) return { type: 'packed', value: packed };
  return { type: 'bytes', value: hex(bytes) };
}

function parseFields(bytes: Uint8Array, depth: number): Field[] | null {
  const reader = new Reader(bytes);
  const fields: Field[] = [];
  while (!reader.done) {
    const key = reader.varint();
    if (key === null) return null;
    const number = Number(key >> 3n);
    const wire = Number(key & 7n);
    if (number < 1 || number > 536870911) return null;
    if (wire === 0) {
      const v = reader.varint();
      if (v === null) return null;
      fields.push({ number, type: 'varint', value: asNumber(v) });
    } else if (wire === 1 || wire === 5) {
      const raw = reader.take(wire === 1 ? 8 : 4);
      if (!raw) return null;
      const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      const float = wire === 1 ? view.getFloat64(0, true) : view.getFloat32(0, true);
      const fixed = wire === 1 ? `${view.getBigUint64(0, true)}` : view.getUint32(0, true);
      fields.push(
        plausible(float)
          ? { number, type: wire === 1 ? 'double' : 'float', value: float }
          : { number, type: wire === 1 ? 'fixed64' : 'fixed32', value: fixed },
      );
    } else if (wire === 2) {
      const length = reader.varint();
      const raw = length === null ? null : reader.take(Number(length));
      if (!raw) return null;
      fields.push({ number, ...guessLength(raw, depth) });
    } else {
      return null;
    }
  }
  return fields;
}

function toTree(fields: Field[]): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  for (const { number, type, value } of fields) {
    const key = `#${number} ${type}`;
    const sameNumber = Object.keys(tree).find((k) => k.split(' ')[0] === `#${number}`);
    if (sameNumber === undefined) tree[key] = value;
    else {
      const existing = tree[sameNumber];
      const merged = Array.isArray(existing) && sameNumber.endsWith('[]') ? existing : [existing];
      delete tree[sameNumber];
      tree[`#${number} ${type}[]`] = [...merged, value];
    }
  }
  return tree;
}

export function inferMessage(bytes: Uint8Array): Record<string, unknown> | null {
  const fields = parseFields(bytes, 0);
  return fields && toTree(fields);
}
