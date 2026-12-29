// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, WishKind, WishStatus } from '@voyager/grpc-client';

import { fakeTripsServer, refusal } from './testing/fakeTripsServer';
import { noteOf, type StoredWish, storedWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

vi.mock('../maps/MapCanvas', async () => ({
  MapCanvas: (await import('../maps/testing/FakeMapCanvas')).FakeMapCanvas,
}));

const TRIP_ID = 't1';

function serverWith(...wishes: StoredWish[]) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  server.wishes.push(...wishes);
  return server;
}

const wish = (id: string, text: string, values: Partial<StoredWish>) => storedWish(id, TRIP_ID, text, values);

const village = () =>
  wish('w-village', 'Village A', { kind: WishKind.DESTINATION, position: { latitude: 47.5, longitude: -2.75 } });
const kayak = () =>
  wish('w-kayak', 'Kayak', {
    kind: WishKind.ACTIVITY,
    note: noteOf('Le matin'),
    position: { latitude: 0, longitude: 0 },
  });

async function openMap(server: ReturnType<typeof serverWith>) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Voir la carte' }));
  return within(screen.getByRole('region', { name: 'Carte des envies' }));
}

describe('WishesMap', () => {
  it('asks for no map before the user opens it', async () => {
    const server = serverWith(village());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('button', { name: 'Voir la carte' });
    expect(server.maps.service.getMap).not.toHaveBeenCalled();
  });

  it('opens on all the wishes that have a position, told apart by their type, without the rejected ones', async () => {
    const map = await openMap(
      serverWith(
        village(),
        kayak(),
        wish('w-far', 'Refusée', {
          kind: WishKind.LODGING,
          status: WishStatus.REJECTED,
          position: { latitude: 80, longitude: 100 },
        }),
        wish('w-none', 'Sans position', { kind: WishKind.LODGING }),
      ),
    );
    expect((await map.findByTestId('map')).dataset.start).toBe('0 -2.75 47.5 0');
    expect(map.getAllByTestId('marker')).toHaveLength(2);
    expect(map.getByRole('button', { name: said('Village A, Lieu') })).toBeTruthy();
    expect(map.getByRole('button', { name: said('Kayak, Activité') })).toBeTruthy();
    const legend = within(map.getByRole('list', { name: 'Repères de la carte' }));
    expect(legend.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Lieu', 'Activité']);
  });

  it('shows the wish of the marker clicked, and goes to its card', async () => {
    const map = await openMap(serverWith(village(), kayak()));
    await userEvent.click(await map.findByRole('button', { name: said('Kayak, Activité') }));

    const shown = within(map.getByRole('region', { name: 'Kayak' }));
    expect(shown.getByText('Le matin')).toBeTruthy();
    expect(shown.getByRole('link', { name: 'Ouvrir dans Google Maps' })).toBeTruthy();

    await userEvent.click(shown.getByRole('button', { name: 'Aller à l’envie' }));
    await waitFor(() => {
      expect(document.activeElement?.id).toBe('wish-change-w-kayak');
    });
    expect(map.queryByRole('region', { name: 'Kayak' })).toBeNull();
  });

  it('gives the focus back to the marker once the wish is closed', async () => {
    const map = await openMap(serverWith(kayak()));
    const marker = await map.findByRole('button', { name: said('Kayak, Activité') });
    await userEvent.click(marker);
    await userEvent.click(map.getByRole('button', { name: 'Fermer' }));
    expect(map.queryByRole('region', { name: 'Kayak' })).toBeNull();
    expect(document.activeElement).toBe(marker);
  });

  it('says how to give a position when no wish has one', async () => {
    const server = serverWith(wish('w-none', 'Sans position', { kind: WishKind.LODGING }));
    const map = await openMap(server);
    expect(map.getByText(/Aucune envie n’a encore de position/)).toBeTruthy();
    expect(server.maps.service.getMap).not.toHaveBeenCalled();
  });

  it('leaves the board alone when there is no map', async () => {
    const server = serverWith(village());
    server.maps.failure = refusal(Code.FailedPrecondition, 'MAP_PROVIDER_UNAVAILABLE');
    const map = await openMap(server);
    expect(await map.findByText(/Le fournisseur de la carte ne répond pas/)).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'Village A' })).toBeTruthy();
  });
});
