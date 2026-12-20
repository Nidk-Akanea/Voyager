// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { PluginOrigin, PluginRejectionReason, PluginStatus, type VoyagerClients } from '@voyager/grpc-client';

import type { PluginRuntime } from '../plugins/pluginRuntime';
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

function renderShell(plugins: readonly unknown[]) {
  const clients = {
    accounts: { getMyAccount: () => new Promise(() => undefined) },
    travelers: { listMyTravelers: () => new Promise(() => undefined) },
    diagnostics: { getServiceInfo: () => new Promise(() => undefined) },
    pluginHost: {
      listPlugins: () => Promise.resolve({ plugins }),
      getDiagnosticFacts: () => Promise.resolve({ sources: [] }),
    },
  } as unknown as VoyagerClients;
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ShellProviders locale="fr">
      <AppProviders locale="fr" clients={clients} queryClient={queryClient} pluginRuntime={RUNTIME}>
        <AppShell />
      </AppProviders>
    </ShellProviders>,
  );
}

describe('AppShell', () => {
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
