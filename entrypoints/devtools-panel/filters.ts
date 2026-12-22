import type { Call } from '@/lib/call';
import { failed, nameOf, type Row } from './rows';

export type Filters = {
  text: string;
  protocol: Call['protocol'] | '';
  status: '' | 'failed' | 'ok';
};

export const NO_FILTERS: Filters = { text: '', protocol: '', status: '' };

export function visibleRows(rows: Row[], { text, protocol, status }: Filters, showAll: boolean) {
  const needle = text.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (showAll || r.call) &&
      (!protocol || r.call?.protocol === protocol) &&
      (!status || (status === 'failed') === failed(r)) &&
      nameOf(r).toLowerCase().includes(needle),
  );
}
