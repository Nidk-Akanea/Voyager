// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code } from '@voyager/grpc-client';

import { fakeTripsServer, refusal, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { closeTripPanel, openTripSettings, openTripTravelers } from './testing/openTripPanel';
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
    await openTripTravelers();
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
    await openTripTravelers();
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
    await openTripTravelers();
    const trip = server.trips[0];
    if (trip !== undefined) {
      trip.name = 'Bretagne 2027';
    }
    // Any change reads the trip again, such as taking a traveler out.
    await userEvent.click(
      within(screen.getByRole('listitem', { name: 'Child C' })).getByRole('button', { name: 'Retirer du voyage' }),
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Bretagne 2027', hidden: true })).toBeTruthy();
    await closeTripPanel();
    await openTripSettings();

    await expect
      .poll(() => screen.getByRole<HTMLInputElement>('textbox', { name: 'Nom du voyage', hidden: true }).value)
      .toBe('Bretagne 2027');
  });

  it('shows the seven stages of a trip, with the draft open and the others to come', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    renderTrips(server, <TripsPage />);

    await openTrip('Été en Bretagne');
    const stages = within(screen.getByRole('navigation', { name: 'Étapes du voyage' }));

    expect(stages.getAllByRole('listitem').map((stage) => stage.textContent)).toEqual([
      'Ébauche',
      'Chiffrageà venir',
      'Planificationà venir',
      'Devisà venir',
      'Voyage finalà venir',
      'En voyageà venir',
      'Bilanà venir',
    ]);
    expect(stages.getByRole('listitem', { current: 'step' }).textContent).toBe('Ébauche');
    // Nothing to open yet: neither a button nor a link says otherwise.
    expect(stages.queryByRole('button')).toBeNull();
    expect(stages.queryByRole('link')).toBeNull();
  });

  it('keeps a panel open on a click beside it, and closes it on Escape', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    renderTrips(server, <TripsPage />);
    await openTrip('Été en Bretagne');
    await openTripSettings();
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nom du voyage' });
    await userEvent.type(name, ' 2027');

    const backdrop = document.querySelector('.fui-OverlayDrawer__backdrop');
    if (backdrop === null) {
      throw new Error('The panel has no backdrop.');
    }
    await userEvent.click(backdrop);
    expect(name.value).toBe('Été en Bretagne 2027');
    expect(name.isConnected).toBe(true);

    await userEvent.clear(name);
    await userEvent.type(name, 'Été en Bretagne{Escape}');
    await expect.poll(() => screen.queryByRole('dialog', { hidden: true })).toBeNull();
  });

  it('asks before a panel closes with something typed, and gives the keyboard back to the user who stays', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    renderTrips(server, <TripsPage />);
    await openTrip('Été en Bretagne');
    await openTripTravelers();
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau voyageur' }));
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: /^Nom/ });

    for (const stay of ['{Escape}', '{Enter}']) {
      await userEvent.type(name, 'D{Escape}');
      expect(await screen.findByText(/Ce que vous avez saisi n’a pas été envoyé/)).toBeTruthy();
      await userEvent.keyboard(stay);
      expect(screen.queryByText(/Ce que vous avez saisi n’a pas été envoyé/)).toBeNull();
      expect(document.activeElement).toBe(name);
    }
    expect(name.value).toBe('DD');

    await closeTripPanel();
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer sans envoyer' }));
    await expect.poll(() => screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(server.travelers.map((traveler) => traveler.name)).not.toContain('DD');
  });

  it('keeps a panel open while a change is sent, to show its failure', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    let refuse: () => void = () => undefined;
    vi.mocked(server.clients.trips.renameTrip).mockImplementation(
      () =>
        new Promise((_, reject) => {
          refuse = () => {
            reject(refusal(Code.InvalidArgument, 'NAME_TOO_LONG'));
          };
        }),
    );
    renderTrips(server, <TripsPage />);
    await openTrip('Été en Bretagne');
    await openTripSettings();
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom du voyage' }), ' 2027{Enter}');

    await closeTripPanel();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText(/Ce que vous avez saisi n’a pas été envoyé/)).toBeNull();
    refuse();

    expect(await screen.findByText(/dépasse 100 caractères/)).toBeTruthy();
  });

  it('keeps a panel open while a traveler is taken out of the trip', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [CHILD_C] });
    vi.mocked(server.clients.trips.removeTravelerFromTrip).mockReturnValue(new Promise(() => undefined));
    renderTrips(server, <TripsPage />);
    await openTrip('Été en Bretagne');
    await openTripTravelers();
    await userEvent.click(screen.getByRole('button', { name: 'Retirer du voyage' }));

    await closeTripPanel();
    await userEvent.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('renames a trip', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Été en Bretagne', createdByMe: false, travelerIds: [] });
    renderTrips(server, <TripsPage />);

    await openTrip('Été en Bretagne');
    await openTripSettings();
    const name = screen.getByRole('textbox', { name: 'Nom du voyage' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Bretagne 2027');
    await userEvent.click(screen.getByRole('button', { name: 'Renommer' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Bretagne 2027', hidden: true })).toBeTruthy();
  });

  it('offers to delete a trip to its creator only, after a warning', async () => {
    const server = serverWithChild();
    server.trips.push(
      { id: 't1', name: 'Été en Bretagne', createdByMe: true, travelerIds: [CHILD_C] },
      { id: 't2', name: 'Hiver à Lyon', createdByMe: false, travelerIds: [] },
    );
    renderTrips(server, <TripsPage />);

    await openTrip('Hiver à Lyon');
    await openTripSettings();
    expect(screen.queryByRole('button', { name: 'Supprimer ce voyage', hidden: true })).toBeNull();
    await closeTripPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));

    await openTrip('Été en Bretagne');
    await openTripSettings();
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce voyage', hidden: true }));
    const dialog = await screen.findByRole('alertdialog', { hidden: true });
    expect(within(dialog).getByText(/C’est définitif/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer', hidden: true }));

    // jsdom keeps the page hidden from screen readers once a panel has closed; a browser does not.
    expect(await screen.findByRole('listitem', { name: 'Hiver à Lyon', hidden: true })).toBeTruthy();
    expect(screen.queryByRole('listitem', { name: 'Été en Bretagne', hidden: true })).toBeNull();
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
