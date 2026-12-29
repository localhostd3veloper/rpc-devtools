import type { CSSProperties, ReactNode } from 'react';
import { useSplit } from './use-split';

type Props = { requestLabel: string; request: ReactNode; responseLabel: string; response: ReactNode };

export function DetailPanes({ requestLabel, request, responseLabel, response }: Props) {
  const { split, bodyRef, dividerProps } = useSplit<HTMLDivElement>({ stacked: true, storageKey: 'rpc-devtools:detail-split', defaultSplit: 0.4 });
  return (
    <div ref={bodyRef} className="detail-panes" style={{ '--split': split } as CSSProperties}>
      <section className="detail-pane" aria-label={requestLabel} tabIndex={0}>
        {request}
      </section>
      <div
        className="divider"
        role="separator"
        tabIndex={0}
        aria-label={`Resize ${requestLabel.toLowerCase()} and ${responseLabel.toLowerCase()}`}
        aria-orientation="horizontal"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={Math.round(split * 100)}
        {...dividerProps}
      />
      <section className="detail-pane" aria-label={responseLabel} tabIndex={0}>
        {response}
      </section>
    </div>
  );
}
