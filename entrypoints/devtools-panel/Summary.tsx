import { failed, type Row } from './rows';

type Props = { listed: Row[]; visible: Row[]; onlyFailed: boolean; onOnlyFailed: (only: boolean) => void };

export function Summary({ listed, visible, onlyFailed, onOnlyFailed }: Props) {
  const failedCount = listed.filter(failed).length;
  const otherCount = listed.filter((r) => !r.call).length;
  const tally = (pick: (r: Row) => boolean, noun: string) => {
    const total = listed.filter(pick).length;
    const shown = visible.filter(pick).length;
    return `${shown === total ? '' : `${shown} / `}${total} ${noun}${total === 1 ? '' : 's'}`;
  };
  return (
    <footer className="summary" aria-label="Summary">
      <span className="count">
        {tally((r) => Boolean(r.call), 'call')}
        {otherCount > 0 && `, ${tally((r) => !r.call, 'other request')}`}
      </span>
      {failedCount > 0 && (
        <button
          type="button"
          className="failed-count"
          aria-pressed={onlyFailed}
          title={onlyFailed ? 'Show every status' : 'Show only failed calls'}
          onClick={() => onOnlyFailed(!onlyFailed)}
        >
          {failedCount} failed
        </button>
      )}
    </footer>
  );
}
