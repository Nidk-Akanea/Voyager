// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Backdrop, PluginOrigin, PluginRejectionReason, PluginStatus, type VoyagerClients } from '@voyager/grpc-client';

import { fakeTripsServer, withProfile } from '../features/trips/testing/fakeTripsServer';
import { openTrip } from '../features/trips/testing/posters';
import type { PluginRuntime } from '../plugins/pluginRuntime';
import { SetAmbienceContext, type Ambience } from './ambience/ambienceContext';
import { collectionImage } from './ambience/backdropCollection';
import { AppProviders } from './AppProviders';
import { AppShell } from './AppShell';
import { ShellProviders } from './ShellProviders';

const RUNTIME: PluginRuntime = {
  importModule: () => Promise.reject(new Error('not in these tests')),
  fetchText: () => Promise.resolve(undefined),
  resolve: (path) => `test://${path}`,
};

function plugin(id: string, status: PluginStatus) {
  return {
    folder: id,
    id,
    version: '1.2.3',
    status,
    rejectionReason: PluginRejectionReason.UNSPECIFIED,
    uiModule: '',
    provides: [],
    contracts: [],
    origin: PluginOrigin.SHIPPED,
  };
}

function renderShell(
  plugins: readonly unknown[],
  tripClients: Partial<VoyagerClients> = {},
  setAmbience: (ambience: Ambience | undefined) => void = () => undefined,
) {
  const clients = {
    accounts: { getMyAccount: () => new Promise(() => undefined) },
    travelers: { listMyTravelers: () => new Promise(() => undefined) },
    diagnostics: { getServiceInfo: () => new Promise(() => undefined) },
    pluginHost: {
      listPlugins: () => Promise.resolve({ plugins }),
      getDiagnosticFacts: () => Promise.resolve({ sources: [] }),
    },
    ...tripClients,
  } as unknown as VoyagerClients;
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ShellProviders locale="fr">
      <AppProviders locale="fr" clients={clients} queryClient={queryClient} pluginRuntime={RUNTIME}>
        <SetAmbienceContext.Provider value={setAmbience}>
          <AppShell />
        </SetAmbienceContext.Provider>
      </AppProviders>
    </ShellProviders>,
  );
}

describe('AppShell', () => {
  it('gives the window the ambience of the open trip, on its tab only', async () => {
    const server = fakeTripsServer();
    const profile = withProfile(server);
    server.trips.push({
      id: '0190a0a0-0000-7000-8000-0000000000d1',
      name: 'Bretagne',
      createdByMe: true,
      ambience: { backdrop: Backdrop.CITY, presence: 40 },
      travelerIds: [profile.id],
    });
    const { accounts, travelers, trips, wishBoard } = server.clients;
    const setAmbience = vi.fn<(ambience: Ambience | undefined) => void>();
    renderShell([], { accounts, travelers, trips, wishBoard }, setAmbience);
    const shown = () => setAmbience.mock.lastCall?.[0];

    await openTrip('Bretagne');
    await expect.poll(shown).toEqual({ image: collectionImage(Backdrop.CITY), presence: 40 });

    await userEvent.click(screen.getByRole('tab', { name: 'Voyageurs' }));
    expect(shown()).toBeUndefined();

    await userEvent.click(screen.getByRole('tab', { name: 'Voyages' }));
    expect(shown()).toEqual({ image: collectionImage(Backdrop.CITY), presence: 40 });
  });

  it('opens on the trips, next to the travelers and "About"', () => {
    renderShell([plugin('diagnostics-clock', PluginStatus.LOADED)]);

    expect(screen.getAllByRole('tab')).toHaveLength(3);
    for (const name of ['Voyages', 'Voyageurs', 'À propos']) {
      expect(screen.getByRole('tab', { name })).toBeTruthy();
    }
    expect(screen.getByRole('tab', { name: 'Voyages' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows "About" without waiting for the profile', async () => {
    renderShell([plugin('diagnostics-clock', PluginStatus.LOADED)]);

    await userEvent.click(screen.getByRole('tab', { name: 'À propos' }));

    expect(await screen.findByRole('heading', { name: 'À propos de Voyager' })).toBeTruthy();
  });

  it('says on "About" that no plugin is active when they are all disabled', async () => {
    renderShell([plugin('diagnostics-clock', PluginStatus.DISABLED)]);
    await userEvent.click(screen.getByRole('tab', { name: 'À propos' }));

    expect(await screen.findByText('Aucun plugin n’est actif.')).toBeTruthy();
  });
});
