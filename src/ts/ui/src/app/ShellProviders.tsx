// What every page of the app is drawn in, whether or not a server answers: Fluent UI theme and translations.
import { FluentProvider, webLightTheme, type Theme } from '@fluentui/react-components';
import { LocalizationProvider } from '@fluent/react';
import { useMemo, type ReactNode } from 'react';

import { createLocalization, type Locale } from '../i18n/localization';

export interface ShellProvidersProps {
  readonly locale: Locale;
  /** The light theme of Fluent UI by default. */
  readonly theme?: Theme;
  readonly children: ReactNode;
}

/** Gives its children the Fluent UI theme and the translations of the chosen locale. */
export function ShellProviders({ locale, theme = webLightTheme, children }: ShellProvidersProps) {
  const localization = useMemo(() => createLocalization(locale), [locale]);

  return (
    <FluentProvider theme={theme}>
      <LocalizationProvider l10n={localization}>{children}</LocalizationProvider>
    </FluentProvider>
  );
}
