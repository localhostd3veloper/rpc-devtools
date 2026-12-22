import type { Theme } from './theme';
import type { PanelSettings } from './use-settings';

export function SettingsRow({ settings }: { settings: PanelSettings }) {
  return (
    <div className="toolbar settings" id="panel-settings">
      <label className="check" title="Also list requests that are not tRPC, gRPC-web or Connect calls">
        <input type="checkbox" checked={settings.showAll} onChange={(e) => settings.setShowAll(e.target.checked)} />
        All requests
      </label>
      <label className="check" title="Show a second line per call with the URL, HTTP status, method and time spent waiting for the server, like Big request rows in the Network panel">
        <input type="checkbox" checked={settings.bigRows} onChange={(e) => settings.setBigRows(e.target.checked)} />
        Big rows
      </label>
      <label className="check" title="Put every call on one time axis in a column at the end of the list, so you can see which calls ran in parallel and which waited. Hidden while the list is narrow.">
        <input type="checkbox" checked={settings.waterfall} onChange={(e) => settings.setWaterfall(e.target.checked)} />
        Waterfall
      </label>
      <label className="check" title="Masks values under names like password, token or cookie, and anything shaped like a JWT or Bearer token. It can miss secrets stored under other names, so check before you share a copy.">
        <input type="checkbox" checked={settings.reveal} onChange={(e) => settings.setReveal(e.target.checked)} />
        Show secrets
      </label>
      <label className="check theme">
        Theme
        <select className="select" title="Auto follows the DevTools theme" value={settings.theme} onChange={(e) => settings.setTheme(e.target.value as Theme)}>
          <option value="auto">Auto</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
    </div>
  );
}
