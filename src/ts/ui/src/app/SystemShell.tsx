// The theme the system asks for and the translations, for a page of the desktop app.
import type { ReactNode } from 'react';

import type { Locale } from '../i18n/localization';
import { ShellProviders } from './ShellProviders';
import { useSystemDarkTheme } from './useSystemDarkTheme';

export function SystemShell({ locale, children }: { readonly locale: Locale; readonly children: ReactNode }) {
  return (
    <ShellProviders locale={locale} prefersDarkTheme={useSystemDarkTheme()}>
      {children}
    </ShellProviders>
  );
}
