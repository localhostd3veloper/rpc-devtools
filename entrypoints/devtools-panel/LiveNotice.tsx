import type { ReactNode } from 'react';
import { Radio } from 'lucide-react';
import type { Live } from './use-live';

export function LiveNotice({ live, children }: { live: Live; children: ReactNode }) {
  return (
    <div className="notice">
      <p>
        {children} {live.on ? 'Live is on, so run it again to see them.' : 'Turn on Live, then run it again to see them.'}
      </p>
      {!live.on && (
        <button
          type="button"
          className="tool live"
          disabled={!live.pattern || live.busy}
          title={live.pattern ? `Asks for access to ${live.host}` : 'Live capture works on http and https pages'}
          onClick={() => void live.toggle()}
        >
          <Radio size={14} />
          Turn on Live
        </button>
      )}
    </div>
  );
}
