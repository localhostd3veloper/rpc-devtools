import { phasesOf, type Row } from './rows';

export type View = 'decoded' | 'raw' | 'timing';

export const viewsOf = (row: Row): View[] => {
  const views: View[] = row.call ? ['decoded', 'raw'] : ['raw'];
  return phasesOf(row.timings).length ? [...views, 'timing'] : views;
};

export const viewFor = (row: Row, wanted: View): View => {
  if (viewsOf(row).includes(wanted)) return wanted;
  return row.call ? 'decoded' : 'raw';
};
