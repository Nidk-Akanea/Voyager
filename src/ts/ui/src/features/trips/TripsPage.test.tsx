// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Backdrop, Code } from '@voyager/grpc-client';

import { fakeTripsServer, refusal, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { closeTripPanel, openTripSettings, openTripTravelers } from './testing/openTripPanel';
import { findPoster, openTrip } from './testing/posters';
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

/** Types the name on "On part où ?" and sends it; a name that ends with Enter is sent by the keyboard. */
async function createTrip(name: string) {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Nom du voyage' }), name);
  if (!name.endsWith('{Enter}')) {
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));
  }
}

describe('TripsPage', () => {
  it('starts on "On part où ?" when the group has no trip yet', async () => {
    renderTrips(serverWithChild(), <TripsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'On part où ?' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retour aux voyages' })).toBeNull();
  });

  it('creates a trip on the sea, with the user as its only traveler, and opens it', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    await createTrip('Été en Bretagne');

    expect(await screen.findByRole('heading', { level: 1, name: 'Été en Bretagne' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1 voyageur' })).toBeTruthy();
    expect(server.trips).toMatchObject([{ ambience: { backdrop: Backdrop.SEA } }]);
  });

  it('creates a trip with the ambience chosen', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    await userEvent.click(await screen.findByRole('radio', { name: 'Montagne' }));
    await createTrip('Tour des Écrins{Enter}');

    await screen.findByRole('heading', { level: 1, name: 'Tour des Écrins' });
    expect(server.trips).toMatchObject([{ name: 'Tour des Écrins', ambience: { backdrop: Backdrop.MOUNTAIN } }]);
  });

  it('gives each new trip its own identifier', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    await createTrip('Été en Bretagne');
    await userEvent.click(await screen.findByRole('button', { name: 'Retour aux voyages' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau voyage' }));
    await createTrip('Hiver à Lyon');

    await screen.findByRole('heading', { level: 1, name: 'Hiver à Lyon' });
    expect(new Set(server.trips.map((trip) => trip.id)).size).toBe(2);
  });

  it('goes back to the home from "On part où ?" without creating anything', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Rome', createdByMe: true, travelerIds: [] });
    renderTrips(server, <TripsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau voyage' }));
    expect(screen.queryByRole('listitem', { name: 'Rome' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));

    expect(await screen.findByRole('listitem', { name: 'Rome' })).toBeTruthy();
    expect(server.trips).toHaveLength(1);
  });

  it('opens the trip whose answer was lost when the user sends it again, and never creates it twice', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Rome', createdByMe: true, travelerIds: [] });
    renderTrips(server, <TripsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau voyage' }));

    server.loseNextAnswer = true;
    await createTrip('Lisbonne');
    expect(await screen.findByText(/la demande n’a peut-être pas abouti/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Lisbonne' })).toBeTruthy();
    expect(server.trips.map((trip) => trip.name)).toEqual(['Rome', 'Lisbonne']);
  });

  it('creates a new trip when the user changes the name of one whose answer was lost', async () => {
    const server = serverWithChild();
    server.trips.push({ id: 't1', name: 'Rome', createdByMe: true, travelerIds: [] });
    renderTrips(server, <TripsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau voyage' }));

    server.loseNextAnswer = true;
    await createTrip('Lisbonne');
    await screen.findByText(/la demande n’a peut-être pas abouti/);
    await createTrip(' 2027');
    expect(await screen.findByText(/a bien été enregistré/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    await screen.findByRole('heading', { level: 1, name: 'Lisbonne 2027' });
    expect(server.trips.map((trip) => trip.name)).toEqual(['Rome', 'Lisbonne', 'Lisbonne 2027']);
  });

  it('says why a trip is refused', async () => {
    renderTrips(serverWithChild(), <TripsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Créer' }));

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
      'Chiffrage',
      'Planification',
      'Devis',
      'Voyage final',
      'En voyage',
      'Bilan',
    ]);
    expect(stages.getByRole('listitem', { current: 'step' }).textContent).toBe('Ébauche');
    // The others say so to the keyboard and to screen readers, and open nothing.
    const toCome = stages.getAllByRole('button');
    expect(toCome.map((stage) => stage.getAttribute('aria-label')?.replace(/[\u2068\u2069]/g, ''))).toEqual([
      'Chiffrage, à venir',
      'Planification, à venir',
      'Devis, à venir',
      'Voyage final, à venir',
      'En voyage, à venir',
      'Bilan, à venir',
    ]);
    expect(toCome.every((stage) => stage.getAttribute('aria-disabled') === 'true')).toBe(true);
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
    const name = await screen.findByRole('textbox', { name: 'Nom du voyage' });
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
    await userEvent.click(await findPoster('Été en Bretagne'));

    expect(await screen.findByText('Ce voyage n’existe plus.')).toBeTruthy();
  });

  it('says that the server does not answer, and keeps nothing waiting', async () => {
    const server = serverWithChild();
    renderTrips(server, <TripsPage />);

    await screen.findByRole('button', { name: 'Créer' });
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await createTrip('Été en Bretagne');

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(server.trips).toEqual([]);
  });
});
