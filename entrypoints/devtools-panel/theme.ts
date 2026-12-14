export type Theme = 'auto' | 'light' | 'dark';

const THEME_KEY = 'rpc-devtools:theme';

export const savedTheme = (): Theme => {
  const theme = localStorage.getItem(THEME_KEY);
  return theme === 'light' || theme === 'dark' ? theme : 'auto';
};

export function applyTheme(theme: Theme) {
  const dark = theme === 'auto' ? chrome.devtools.panels.themeName === 'dark' : theme === 'dark';
  document.documentElement.classList.toggle('dark', dark);
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
}
