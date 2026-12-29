import { useRef } from 'react';
import { Ban, Download, Radio, Settings, Upload } from 'lucide-react';
import type { Call } from '@/lib/call';
import type { Filters } from './filters';
import { PROTOCOL } from './rows';
import { SettingsRow } from './SettingsRow';
import type { Live } from './use-live';
import type { PanelSettings } from './use-settings';

type Props = {
  hasRows: boolean;
  onClear: () => void;
  onOpenHar: (file: File | undefined) => void;
  onSaveHar: () => void;
  filters: Filters;
  onFilters: (filters: Filters) => void;
  settings: PanelSettings;
  live: Live;
  schemaCount: number;
  onSchemas: () => void;
};

const liveTitle = ({ pattern, on, host }: Live) => {
  if (!pattern) return 'Live capture works on http and https pages';
  if (on) return `Live capture is on for ${host}. Click to turn it off.`;
  return `Show streamed tRPC results, subscription events, and Connect and gRPC-web streams on ${host} as they arrive. Asks for access to this site.`;
};

export function Toolbar({ hasRows, onClear, onOpenHar, onSaveHar, filters, onFilters, settings, live, schemaCount, onSchemas }: Props) {
  const harInput = useRef<HTMLInputElement>(null);
  return (
    <header className="toolbar-wrap">
      <div className="toolbar">
        <button type="button" className="tool icon" aria-label="Clear" title="Clear" onClick={onClear} disabled={!hasRows}>
          <Ban size={14} />
        </button>
        <button type="button" className="tool icon" aria-label="Open HAR" title="Open a HAR file exported from the Network panel or another browser" onClick={() => harInput.current?.click()}>
          <Upload size={14} />
        </button>
        <button type="button" className="tool icon" aria-label="Save HAR" title="Save every captured request as a HAR file you can open here again or send with a bug report" onClick={onSaveHar} disabled={!hasRows}>
          <Download size={14} />
        </button>
        <input
          ref={harInput}
          type="file"
          accept=".har,application/json"
          hidden
          onChange={(e) => {
            onOpenHar(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <span className="toolbar-sep" aria-hidden="true" />
        <div className="filters">
          <input type="search" className="filter" placeholder="Filter by procedure" aria-label="Filter by procedure" value={filters.text} onChange={(e) => onFilters({ ...filters, text: e.target.value })} />
          <label className="check" title="Hide the calls that match the filter and show the rest">
            <input type="checkbox" checked={filters.isInverted} onChange={(e) => onFilters({ ...filters, isInverted: e.target.checked })} />
            Invert
          </label>
          <select className="select" aria-label="Protocol" value={filters.protocol} onChange={(e) => onFilters({ ...filters, protocol: e.target.value as Filters['protocol'] })}>
            <option value="">All protocols</option>
            {(Object.keys(PROTOCOL) as Call['protocol'][]).map((p) => (
              <option key={p} value={p}>
                {PROTOCOL[p].label}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Status" value={filters.status} onChange={(e) => onFilters({ ...filters, status: e.target.value as Filters['status'] })}>
            <option value="">Any status</option>
            <option value="failed">Failed</option>
            <option value="ok">Succeeded</option>
          </select>
          <label className="check">
            <input type="checkbox" checked={settings.preserve} onChange={(e) => settings.setPreserve(e.target.checked)} />
            Preserve log
          </label>
        </div>
        <span className="toolbar-end">
          {settings.reveal && (
            <button type="button" className="tool warn" title="Secret values are visible. Click to mask them again." onClick={() => settings.setReveal(false)}>
              Secrets shown
            </button>
          )}
          <button type="button" className="tool live" aria-pressed={live.on} disabled={!live.pattern || live.busy} onClick={() => void live.toggle()} title={liveTitle(live)}>
            <Radio size={14} />
            Live
          </button>
          <button type="button" className="tool" onClick={onSchemas} title="Add .proto files or a descriptor set">
            Schemas{schemaCount > 0 && <span className="tool-count">{schemaCount}</span>}
          </button>
          <button
            type="button"
            className="tool icon"
            aria-label="Settings"
            title="Settings"
            aria-pressed={settings.settingsOpen}
            aria-expanded={settings.settingsOpen}
            aria-controls="panel-settings"
            onClick={() => settings.setSettingsOpen(!settings.settingsOpen)}
          >
            <Settings size={14} />
          </button>
        </span>
      </div>
      {settings.settingsOpen && <SettingsRow settings={settings} />}
    </header>
  );
}
