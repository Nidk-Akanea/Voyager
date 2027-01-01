// What the screens need once a server is chosen: its clients and the data cache. Drawn inside ShellProviders.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';

import type { RegisteredServer, VoyagerClients } from '@voyager/grpc-client';

import type { Locale } from '../i18n/localization';
import { browserPluginRuntime, type PluginRuntime } from '../plugins/pluginRuntime';
import { AppContext, type OpenedTrips, type SaveAttachment } from './appContext';
import type { WindowClosing } from './closeGuard';

const CALL_RETRIES = 1;

/**
 * The data cache of a server. A call is always sent, and fails at once when the computer is offline: by default, TanStack
 * Query would hold it back and send it when the network returns, while the app promises that nothing is queued (spec of
 * the trip and its travelers, "Partout").
 */
function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // One retry is enough before telling the user something is wrong: the connection state says the rest.
      queries: { retry: CALL_RETRIES, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });
}

export interface AppProvidersProps {
  readonly locale: Locale;
  /** The server the screens show, for the "About" screen; none in tests that need none. */
  readonly server?: RegisteredServer;
  /** The version of the app, for the "About" screen. */
  readonly appVersion?: string;
  /** Clients of that server. */
  readonly clients: VoyagerClients;
  /** Saves an attached file on this computer; none in tests that need none. */
  readonly saveAttachment?: SaveAttachment;
  /** The trips opened on this computer; none in tests that need none. */
  readonly openedTrips?: OpenedTrips;
  /** The closing of the window; none in tests that need none. */
  readonly windowClosing?: WindowClosing;
  /** Data cache; tests pass one that does not retry failed calls. */
  readonly queryClient?: QueryClient;
  /** How plugin modules and translations are loaded; the browser by default, a fake in tests. */
  readonly pluginRuntime?: PluginRuntime;
  readonly children: ReactNode;
}

/** Gives its children the clients of the server shown and the data cache. */
export function AppProviders({
  locale,
  server,
  appVersion,
  clients,
  saveAttachment,
  openedTrips,
  windowClosing,
  queryClient: givenQueryClient,
  pluginRuntime = browserPluginRuntime,
  children,
}: AppProvidersProps) {
  const [defaultQueryClient] = useState(createQueryClient);
  const queryClient = givenQueryClient ?? defaultQueryClient;
  const context = useMemo(
    () => ({ locale, server, appVersion, clients, saveAttachment, openedTrips, windowClosing, pluginRuntime }),
    [locale, server, appVersion, clients, saveAttachment, openedTrips, windowClosing, pluginRuntime],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider value={context}>{children}</AppContext.Provider>
    </QueryClientProvider>
  );
}
