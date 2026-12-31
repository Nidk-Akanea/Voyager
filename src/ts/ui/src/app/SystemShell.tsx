// The theme the system asks for and the translations, for a page of the desktop app; and the ambience a screen gives it.
import { useMemo, useState, type ReactNode } from 'react';

import type { Locale } from '../i18n/localization';
import {
  SetAmbienceContext,
  ShownBackdropContext,
  type Ambience,
  type ShownBackdrop,
} from './ambience/ambienceContext';
import { backgroundOf, createAmbienceTheme } from './ambience/ambienceTheme';
import { backdropUrl } from './ambience/backdropCollection';
import { useBackdropPalette } from './ambience/useBackdropPalette';
import { ShellProviders } from './ShellProviders';
import { useSystemDarkTheme } from './useSystemDarkTheme';

export function SystemShell({ locale, children }: { readonly locale: Locale; readonly children: ReactNode }) {
  const isDark = useSystemDarkTheme();
  const [ambience, setAmbience] = useState<Ambience>();
  const read = useBackdropPalette(backdropUrl(ambience?.backdrop));
  const theme = useMemo(() => createAmbienceTheme(read?.palette.tint, isDark), [read, isDark]);

  const presence = ambience?.presence ?? 0;
  const shown = useMemo<ShownBackdrop | undefined>(() => {
    if (read === undefined) {
      return undefined;
    }
    const { light, dark } = read.palette.mostVisible;
    return {
      url: read.url,
      opacity: (presence / 100) * (isDark ? dark : light),
      background: backgroundOf(theme, isDark),
    };
  }, [read, presence, theme, isDark]);

  return (
    <ShellProviders locale={locale} theme={theme}>
      <SetAmbienceContext.Provider value={setAmbience}>
        <ShownBackdropContext.Provider value={shown}>{children}</ShownBackdropContext.Provider>
      </SetAmbienceContext.Provider>
    </ShellProviders>
  );
}
