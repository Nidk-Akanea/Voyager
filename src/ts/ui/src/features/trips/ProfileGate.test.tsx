// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Code } from '@voyager/grpc-client';

import { ProfileGate } from './ProfileGate';
import { ACCOUNT_NAME, fakeTripsServer, refusal, withProfile } from './testing/fakeTripsServer';
import { renderTrips } from './testing/renderTrips';

const SCREENS = <p>Les écrans des voyages</p>;

describe('ProfileGate', () => {
  it('asks for the profile at the first connection, with the name of the account suggested', async () => {
    const server = fakeTripsServer();
    renderTrips(server, <ProfileGate>{SCREENS}</ProfileGate>);

    expect(await screen.findByRole('heading', { name: 'Créer mon profil' })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: /Nom/ }).value).toBe(ACCOUNT_NAME);
    expect(screen.queryByText('Les écrans des voyages')).toBeNull();
    expect(screen.getByText(/Les membres du groupe verront en entier/)).toBeTruthy();
  });

  it('opens the screens once the profile is created, under the name the user chose', async () => {
    const server = fakeTripsServer();
    renderTrips(server, <ProfileGate>{SCREENS}</ProfileGate>);

    const name = await screen.findByRole('textbox', { name: /Nom/ });
    await userEvent.clear(name);
    await userEvent.type(name, 'TA');
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon profil' }));

    expect(await screen.findByText('Les écrans des voyages')).toBeTruthy();
    expect(server.travelers).toMatchObject([{ isProfile: true, name: 'TA' }]);
  });

  it('sends the same identifier again after a failure, so that a profile sent twice is created once', async () => {
    const server = fakeTripsServer();
    renderTrips(server, <ProfileGate>{SCREENS}</ProfileGate>);
    const create = await screen.findByRole('button', { name: 'Créer mon profil' });

    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.click(create);
    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    await userEvent.click(create);

    await screen.findByText('Les écrans des voyages');
    const calls = (
      server.clients.travelers.createMyProfile as unknown as { mock: { calls: [{ travelerId: string }][] } }
    ).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1]?.[0].travelerId).toBe(calls[0]?.[0].travelerId);
  });

  it('says why the profile is refused, and creates nothing', async () => {
    const server = fakeTripsServer();
    renderTrips(server, <ProfileGate>{SCREENS}</ProfileGate>);

    await userEvent.clear(await screen.findByRole('textbox', { name: /Nom/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon profil' }));

    expect(await screen.findByText('Le nom est obligatoire.')).toBeTruthy();
    expect(server.travelers).toEqual([]);
  });

  it('draws the screens straight away when the user has a profile', async () => {
    const server = fakeTripsServer();
    withProfile(server);
    renderTrips(server, <ProfileGate>{SCREENS}</ProfileGate>);

    expect(await screen.findByText('Les écrans des voyages')).toBeTruthy();
  });

  it('says that the server does not answer, and tries again on request', async () => {
    const server = fakeTripsServer();
    withProfile(server);
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    renderTrips(server, <ProfileGate>{SCREENS}</ProfileGate>);

    await userEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Les écrans des voyages')).toBeTruthy();
  });
});
