import { useState } from 'react';
import { PRESERVE_KEY } from '@/lib/capture';
import { saveTheme, savedTheme, type Theme } from './theme';

const BIG_ROWS_KEY = 'rpc-devtools:big-rows';
const SETTINGS_KEY = 'rpc-devtools:settings-open';

const isStored = (key: string) => localStorage.getItem(key) === '1';

export function usePanelSettings() {
  const [preserve, setPreserve] = useState(() => isStored(PRESERVE_KEY));
  const [bigRows, setBigRows] = useState(() => isStored(BIG_ROWS_KEY));
  const [settingsOpen, setSettingsOpen] = useState(() => isStored(SETTINGS_KEY));
  const [theme, setTheme] = useState(savedTheme);
  const [showAll, setShowAll] = useState(false);
  const [reveal, setReveal] = useState(false);

  const stored = (key: string, set: (on: boolean) => void) => (on: boolean) => {
    set(on);
    localStorage.setItem(key, on ? '1' : '0');
  };

  return {
    preserve,
    setPreserve: stored(PRESERVE_KEY, setPreserve),
    bigRows,
    setBigRows: stored(BIG_ROWS_KEY, setBigRows),
    settingsOpen,
    setSettingsOpen: stored(SETTINGS_KEY, setSettingsOpen),
    theme,
    setTheme: (next: Theme) => {
      setTheme(next);
      saveTheme(next);
    },
    showAll,
    setShowAll,
    reveal,
    setReveal,
  };
}

export type PanelSettings = ReturnType<typeof usePanelSettings>;
