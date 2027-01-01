// Draws a screen of the trips against a fake server, as the app does once the server answered.
import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { AppProviders } from '../../../app/AppProviders';
import { ShellProviders } from '../../../app/ShellProviders';
import type { Locale } from '../../../i18n/localization';
import type { FakeTripsServer } from './fakeTripsServer';

export function renderTrips(
  server: FakeTripsServer,
  screen: ReactNode,
  locale: Locale = 'fr',
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <ShellProviders locale={locale}>
      <AppProviders
        locale={locale}
        clients={server.clients}
        saveAttachment={server.saveAttachment}
        openedTrips={server.openedTrips}
        windowClosing={server.windowClosing}
        queryClient={queryClient}
      >
        {screen}
      </AppProviders>
    </ShellProviders>,
  );
}
