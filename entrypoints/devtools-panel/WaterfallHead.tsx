import type { WaterfallLayout } from './waterfall-layout';

export function WaterfallHead({ layout }: { layout?: WaterfallLayout }) {
  if (!layout?.ruler.length) return <th className="waterfall">Waterfall</th>;
  return (
    <th className="waterfall" aria-label="Waterfall" title={layout.title}>
      <span className="wf-ruler" aria-hidden="true">
        {layout.ruler.map((mark) => (
          <span key={mark.label} className="wf-label" style={{ left: `${mark.pct}%` }}>
            {mark.label}
          </span>
        ))}
      </span>
    </th>
  );
}
