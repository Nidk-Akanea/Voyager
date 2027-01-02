// The theme the system asks for and the translations, for a page of the desktop app; and the ambience a screen gives it.
import { useMemo, useState, type ReactNode } from 'react';

import type { Locale } from '../i18n/localization';
import {
  BackdropUrlContext,
  SetAmbienceContext,
  ShownBackdropContext,
  type Ambience,
  type ShownBackdrop,
} from './ambience/ambienceContext';
import { backgroundOf, createAmbienceTheme } from './ambience/ambienceTheme';
import { useBackdropPalette } from './ambience/useBackdropPalette';
import { ShellProviders } from './ShellProviders';
import { useSystemDarkTheme } from './useSystemDarkTheme';

export interface SystemShellProps {
  readonly locale: Locale;
  /** The ambience while no screen gives one; plain by default. */
  readonly defaultAmbience?: Ambience;
  readonly children: ReactNode;
}

export function SystemShell({ locale, defaultAmbience, children }: SystemShellProps) {
  const isDark = useSystemDarkTheme();
  const [given, setAmbience] = useState<Ambience>();
  const ambience = given ?? defaultAmbience;
  const read = useBackdropPalette(ambience?.image);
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
        <BackdropUrlContext.Provider value={read?.url}>
          <ShownBackdropContext.Provider value={shown}>{children}</ShownBackdropContext.Provider>
        </BackdropUrlContext.Provider>
      </SetAmbienceContext.Provider>
    </ShellProviders>
  );
}
