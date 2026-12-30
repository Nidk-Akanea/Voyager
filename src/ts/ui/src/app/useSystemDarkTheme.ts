// Whether the system asks for a dark theme, and every change of mind while the app is open: the buttons Windows draws in
// the title bar follow it too, and would vanish on a page that stayed as it was.
import { useSyncExternalStore } from 'react';

const DARK_THEME_QUERY = '(prefers-color-scheme: dark)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(DARK_THEME_QUERY);
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
  };
}

export function useSystemDarkTheme(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(DARK_THEME_QUERY).matches);
}
