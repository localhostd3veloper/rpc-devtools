import type { Call } from '@/lib/call';
import { failed, nameOf, type Row } from './rows';

export type Filters = {
  text: string;
  isInverted: boolean;
  protocol: Call['protocol'] | '';
  status: '' | 'failed' | 'ok';
};

export const NO_FILTERS: Filters = { text: '', isInverted: false, protocol: '', status: '' };

export function visibleRows(rows: Row[], { text, isInverted, protocol, status }: Filters, showAll: boolean) {
  const needle = text.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (showAll || r.call) &&
      (!protocol || r.call?.protocol === protocol) &&
      (!status || (status === 'failed') === failed(r)) &&
      (!needle || nameOf(r).toLowerCase().includes(needle) !== isInverted),
  );
}
