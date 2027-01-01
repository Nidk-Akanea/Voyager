// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Backdrop } from '@voyager/grpc-client';

import { SetAmbienceContext, type Ambience } from '../../app/ambience/ambienceContext';
import { collectionImage } from '../../app/ambience/backdropCollection';
import { dataUrl } from './dataUrl';
import { bytesOf } from './testing/fakeImages';
import { fakeTripsServer, withProfile, type FakeTripsServer, type StoredTrip } from './testing/fakeTripsServer';
import { findPoster, openTrip } from './testing/posters';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripsPage } from './TripsPage';

function serverWith(...trips: readonly Partial<StoredTrip>[]): FakeTripsServer {
  const server = fakeTripsServer();
  withProfile(server);
  trips.forEach((trip, index) => {
    server.trips.push({
      id: `t${String(index + 1)}`,
      name: `Voyage ${String(index + 1)}`,
      createdByMe: true,
      travelerIds: [],
      ...trip,
    });
  });
  return server;
}

const urlOf = (backdrop: Backdrop) => collectionImage(backdrop)?.url;

async function findImage(name: string): Promise<HTMLImageElement> {
  const poster = await findPoster(name);
  return vi.waitFor(() => {
    const image = poster.querySelector<HTMLImageElement>('img[alt=""]');
    if (image === null) {
      throw new Error('The poster has no image yet.');
    }
    return image;
  });
}

describe('the home', () => {
  it('shows the three moments, with how many trips are prepared and the others to come', async () => {
    renderTrips(serverWith({}, {}), <TripsPage />);

    const path = within(await screen.findByRole('navigation', { name: 'Moments des voyages' }));

    const moments = path.getAllByRole('listitem').map((moment) => moment.textContent.replace(/[\u2068\u2069]/g, ''));
    expect(moments).toEqual(['En préparation2 voyages', 'Prêts à partirà venir', 'Réalisésà venir']);
    expect(path.getByRole('listitem', { current: true }).textContent).toContain('En préparation');
    // Nothing to open yet: no button says otherwise.
    expect(path.queryByRole('button')).toBeNull();
  });

  it('tells on a poster the name, the stage, the travelers and the wishes that await my opinion', async () => {
    const server = serverWith({ name: 'Été en Bretagne' }, { name: 'Rome' });
    const [profile] = server.travelers;
    server.trips[0]?.travelerIds.push(profile?.id ?? '');
    server.awaitedOpinions.t1 = 2;
    renderTrips(server, <TripsPage />);

    const poster = await findPoster('Été en Bretagne');
    expect(within(poster).getByText('Ébauche')).toBeTruthy();
    expect(within(poster).getByText('1 voyageur')).toBeTruthy();
    expect(within(poster).getByText(said('2 envies attendent votre avis'))).toBeTruthy();
    expect(within(await findPoster('Rome')).queryByText(said(/votre avis/))).toBeNull();
  });

  it('shows the first travelers and counts the others', async () => {
    const server = serverWith({ name: 'Rome' });
    for (let index = 1; index <= 6; index++) {
      const id = `traveler-${String(index)}`;
      server.travelers.push({
        id,
        isProfile: false,
        isMine: true,
        name: `T${String(index)}`,
        nickname: '',
        description: '',
      });
      server.trips[0]?.travelerIds.push(id);
    }
    renderTrips(server, <TripsPage />);

    const poster = await findPoster('Rome');

    expect(within(poster).getAllByRole('img', { hidden: true })).toHaveLength(4);
    expect(within(poster).getByText('+2')).toBeTruthy();
    expect(within(poster).getByText(said('6 voyageurs'))).toBeTruthy();
  });

  it('shows the image of the trip, even one its pages do not show', async () => {
    renderTrips(serverWith({ ambience: { backdrop: Backdrop.DESERT, presence: 0 } }), <TripsPage />);

    expect((await findImage('Voyage 1')).getAttribute('src')).toBe(urlOf(Backdrop.DESERT));
  });

  it('shows the picture of the group, and the sea when it cannot be drawn', async () => {
    const pictures = [{ id: 'p1', image: bytesOf('p1'), thumbnail: bytesOf('small') }];
    const ambience = { backdrop: Backdrop.SEA, pictureId: 'p1', presence: 60 };
    renderTrips(serverWith({ pictures, ambience }), <TripsPage />);

    const image = await findImage('Voyage 1');
    expect(image.src).toBe(dataUrl(bytesOf('p1'), 'image/webp'));

    fireEvent.error(image);
    expect(image.getAttribute('src')).toBe(urlOf(Backdrop.SEA));
  });

  it('shows the sea for a picture that cannot be read', async () => {
    renderTrips(serverWith({ ambience: { backdrop: Backdrop.SEA, pictureId: 'gone', presence: 60 } }), <TripsPage />);

    expect((await findImage('Voyage 1')).getAttribute('src')).toBe(urlOf(Backdrop.SEA));
  });

  it('puts the trips never opened first, then the last one opened, and keeps the order', async () => {
    const server = serverWith({ name: 'Rome' }, { name: 'Lyon' }, { name: 'Gand' });
    server.openedTripIds = ['t3', 't1'];
    renderTrips(server, <TripsPage />);
    await findPoster('Rome');
    const order = () =>
      screen
        .getAllByRole('listitem')
        .slice(3)
        .map((trip) => trip.getAttribute('aria-label'));
    expect(order()).toEqual(['Lyon', 'Gand', 'Rome']);

    await openTrip('Rome');
    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));

    await findPoster('Rome');
    expect(order()).toEqual(['Lyon', 'Rome', 'Gand']);
    expect(server.openedTripIds).toEqual(['t1', 't3']);
  });

  it('shows and opens the trips even when the desktop app keeps no order', async () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    const server = serverWith({ name: 'Rome' });
    const failure = () => Promise.reject(new Error('The bridge is broken.'));
    renderTrips({ ...server, openedTrips: { list: failure, markOpened: failure } }, <TripsPage />);

    expect(await openTrip('Rome')).toBeTruthy();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('opens a trip with the keyboard', async () => {
    renderTrips(serverWith({ name: 'Rome' }), <TripsPage />);
    (await findPoster('Rome')).focus();

    await userEvent.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { level: 1, name: 'Rome' })).toBeTruthy();
  });
});

describe('the page that makes a trip', () => {
  const nameField = () => screen.findByRole<HTMLInputElement>('textbox', { name: 'Nom du voyage' });

  it('stays while I type, even when another member creates the first trip', async () => {
    const server = serverWith();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderTrips(server, <TripsPage />, 'fr', queryClient);
    await userEvent.type(await nameField(), 'Lisbonne');

    server.trips.push({ id: 't9', name: 'Rome', createdByMe: false, travelerIds: [] });
    await queryClient.invalidateQueries();

    // The home has a trip now: there is something to go back to.
    expect(await screen.findByRole('button', { name: 'Retour aux voyages' })).toBeTruthy();
    expect((await nameField()).value).toBe('Lisbonne');
  });

  it('stays with its message when the answer for the first trip of the group is lost', async () => {
    const server = serverWith();
    renderTrips(server, <TripsPage />);
    const field = await nameField();

    server.loseNextAnswer = true;
    await userEvent.type(field, 'Lisbonne{Enter}');
    await screen.findByRole('button', { name: 'Retour aux voyages' });
    expect(screen.getByText(/la demande n’a peut-être pas abouti/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Lisbonne' })).toBeTruthy();
    expect(server.trips).toHaveLength(1);
  });

  it('takes the keyboard to the name, and back to its button', async () => {
    renderTrips(serverWith({}), <TripsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau voyage' }));
    expect(document.activeElement).toBe(await nameField());

    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    expect(document.activeElement).toBe(await screen.findByRole('button', { name: 'Nouveau voyage' }));
  });

  it('counts the new trip among those opened', async () => {
    const server = serverWith();
    renderTrips(server, <TripsPage />);

    await userEvent.type(await nameField(), 'Rome{Enter}');

    await screen.findByRole('heading', { level: 1, name: 'Rome' });
    expect(server.openedTripIds).toEqual(server.trips.map((trip) => trip.id));
  });
});

describe('the window', () => {
  it('follows the ambience being chosen for a new trip, which the trip opens with', async () => {
    const setAmbience = vi.fn<(ambience: Ambience | undefined) => void>();
    const server = serverWith();
    renderTrips(
      server,
      <SetAmbienceContext.Provider value={setAmbience}>
        <TripsPage />
      </SetAmbienceContext.Provider>,
    );
    const image = () => setAmbience.mock.lastCall?.[0]?.image;
    await userEvent.click(await screen.findByRole('radio', { name: 'Montagne' }));
    expect(image()).toBe(collectionImage(Backdrop.MOUNTAIN));
    // The trip is never read: its page only knows what the creation said.
    vi.mocked(server.clients.trips.getTrip).mockReturnValue(new Promise(() => undefined));

    await userEvent.type(screen.getByRole('textbox', { name: 'Nom du voyage' }), 'Écrins{Enter}');

    await screen.findByRole('button', { name: 'Retour aux voyages' });
    expect(image()).toBe(collectionImage(Backdrop.MOUNTAIN));
  });
});
