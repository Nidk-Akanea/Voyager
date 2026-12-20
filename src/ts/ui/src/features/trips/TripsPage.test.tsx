// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Code } from '@voyager/grpc-client';

import { fakeTripsServer, refusal, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { renderTrips } from './testing/renderTrips';
import { TripsPage } from './TripsPage';

const CHILD_C = '0190a0a0-0000-7000-8000-0000000000c1';

function serverWithChild(): FakeTripsServer {
  const server = fakeTripsServer();
  withProfile(server);
  server.travelers.push({
    id: CHILD_C,
    isProfile: false,
    isMine: true,
    name: 'Child C',
    nickname: '',
    description: '',
  });
  return server;
}

async function openTrip(name: string) {
  await userEvent.click(within(await screen.findByRole('listitem', { name })).getByRole('button', { name: 'Ouvrir' }));
  return screen.findByRole('heading', { level: 1, name });
}

describe('TripsPage', () => {
  it('says when the group has no trip yet', async () => {
    renderTrips(serverWithChild(), <TripsPage />);

    expect(await screen.findByText('Le groupe n’a pas encore de voyage.')).toBeTruthy();
  });

  it('creates a trip, with the user as its only traveler', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nom du nouveau voyage' }), 'Été en Bretagne');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le voyage' }));

    const trip = await screen.findByRole('listitem', { name: 'Été en Bretagne' });
    expect(within(trip).getByText('1 voyageur')).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Nom du nouveau voyage' }).value).toBe('');
  });

  it('gives each new trip its own identifier', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    for (const name of ['Été en Bretagne', 'Hiver à Lyon']) {
      await userEvent.type(await screen.findByRole('textbox', { name: 'Nom du nouveau voyage' }), name);
      await userEvent.click(screen.getByRole('button', { name: 'Créer le voyage' }));
      await screen.findByRole('listitem', { name });
    }

    expect(new Set(server.trips.map((trip) => trip.id)).size).toBe(2);
  });

  it('shows a trip whose answer was lost, and creates a new one when the user sends a changed name', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);
    const name = await screen.findByRole('textbox', { name: 'Nom du nouveau voyage' });
    const create = screen.getByRole('button', { name: 'Créer le voyage' });

    await userEvent.type(name, 'Rome');
    server.loseNextAnswer = true;
    await userEvent.click(create);
    expect(await screen.findByText(/la demande n’a peut-être pas abouti/)).toBeTruthy();
    // Read again after the failure: the trip was created after all.
    expect(await screen.findByRole('listitem', { name: 'Rome' })).toBeTruthy();

    await userEvent.type(name, ' 2027');
    await userEvent.click(create);
    expect(await screen.findByText(/a bien été enregistré/)).toBeTruthy();
    await userEvent.click(create);

    expect(await screen.findByRole('listitem', { name: 'Rome 2027' })).toBeTruthy();
    expect(server.trips.map((trip) => trip.name)).toEqual(['Rome', 'Rome 2027']);
  });

  it('says why a trip is refused', async () => {
    renderTrips(serverWithChild(), <TripsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Créer le voyage' }));

    expect(await screen.findByText('Le nom est obligatoire.')).toBeTruthy();
  });

  it('adds the travelers of the user to a trip, in order, and takes them out', async () => {
    const server = serverWithChild();
    server.trips.push({
      id: 't1',
      name: 'Été en Bretagne',
      createdByMe: true,
      travelerIds: [server.travelers[0]?.id ?? ''],
    });
    renderTrips(server, <TripsPage />);

    await openTrip('Été en Bretagne');
    expect(screen.getByText(/Les membres du groupe verront en entier/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('listitem', { name: 'Child C' })).toBeTruthy();
    expect(server.trips[0]?.travelerIds).toEqual([server.travelers[0]?.id, CHILD_C]);
    // Everyone is in the trip: nobody left to add.
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ajouter' }).disabled).toBe(true);

    await userEvent.click(
      within(screen.getByRole('listitem', { name: 'Child C' })).getByRole('button', { name: 'Retirer du voyage' }),
    );
    await expect.poll(() => screen.queryByRole('listitem', { name: 'Child C' })).toBeNull();
    expect(server.travelers).toHaveLength(2);
  });

  it('declares a new traveler from the trip, then adds them', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
    renderTrips(server, <TripsPage />);

    await openTrip('Été en Bretagne');
    expect(screen.getByText('Personne ne part encore.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau voyageur' }));
    const dialog = await screen.findByRole('region', { name: 'Nouveau voyageur' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Nom/ }), 'Member B');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Déclarer et ajouter au voyage' }));

    expect(await screen.findByRole('listitem', { name: 'Member B' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Nouveau voyageur' })).toBeNull();
  });

  it('shows the name another member gave until the user types one', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [CHILD_C] });
    renderTrips(server, <TripsPage />);

    await openTrip('Été en Bretagne');
    const trip = server.trips[0];
    if (trip !== undefined) {
      trip.name = 'Bretagne 2027';
    }
    // Any change reads the trip again, such as taking a traveler out.
    await userEvent.click(
      within(screen.getByRole('listitem', { name: 'Child C' })).getByRole('button', { name: 'Retirer du voyage' }),
    );

    await expect
      .poll(() => screen.getByRole<HTMLInputElement>('textbox', { name: 'Nom du voyage' }).value)
      .toBe('Bretagne 2027');
  });

  it('renames a trip', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    renderTrips(server, <TripsPage />);

    await openTrip('Été en Bretagne');
    const name = screen.getByRole('textbox', { name: 'Nom du voyage' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Bretagne 2027');
    await userEvent.click(screen.getByRole('button', { name: 'Renommer' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Bretagne 2027' })).toBeTruthy();
  });

  it('offers to delete a trip to its creator only, after a warning', async () => {
    const server = serverWithChild();
    server.trips.push(
      { id: 't1', name: 'Été en Bretagne', createdByMe: true, travelerIds: [CHILD_C] },
      { id: 't2', name: 'Hiver à Lyon', createdByMe: false, travelerIds: [] },
    );
    renderTrips(server, <TripsPage />);

    await openTrip('Hiver à Lyon');
    expect(screen.queryByRole('button', { name: 'Supprimer ce voyage' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));

    await openTrip('Été en Bretagne');
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce voyage' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/C’est définitif/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByRole('listitem', { name: 'Hiver à Lyon' })).toBeTruthy();
    expect(screen.queryByRole('listitem', { name: 'Été en Bretagne' })).toBeNull();
    expect(server.travelers.map((traveler) => traveler.name)).toContain('Child C');
  });

  it('says plainly that a trip deleted by another member no longer exists', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    renderTrips(server, <TripsPage />);
    await screen.findByRole('listitem', { name: 'Été en Bretagne' });

    server.trips.splice(0, 1);
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));

    expect(await screen.findByText('Ce voyage n’existe plus.')).toBeTruthy();
  });

  it('says that the server does not answer, and keeps nothing waiting', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nom du nouveau voyage' }), 'Été en Bretagne');
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le voyage' }));

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(server.trips).toEqual([]);
  });
});
