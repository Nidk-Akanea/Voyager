// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, ConnectError, WishKind, WishStatus } from '@voyager/grpc-client';

import { CLICKED_POINT } from '../maps/testing/FakeMapCanvas';
import { placeAt } from '../maps/testing/fakeMaps';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { storedWish, type StoredWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

vi.mock('../maps/MapCanvas', async () => ({
  MapCanvas: (await import('../maps/testing/FakeMapCanvas')).FakeMapCanvas,
}));

const TRIP_ID = 't1';
const POSITION = { latitude: 47.5, longitude: -2.75 };

/** A trip with one wish, the kayak. */
function serverWithKayak(values: Partial<StoredWish> = {}) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak = storedWish('w-kayak', TRIP_ID, 'Kayak', { kind: WishKind.ACTIVITY, ...values });
  server.wishes.push(kayak);
  return { server, kayak };
}

async function card() {
  return within(await screen.findByRole('listitem', { name: 'Kayak' }));
}

type Dialog = Awaited<ReturnType<typeof card>>;

const field = (dialog: Dialog) => dialog.getByRole<HTMLInputElement>('textbox', { name: 'Coordonnées' });

async function openPosition(server: FakeTripsServer) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await userEvent.click((await card()).getByRole('button', { name: /position/ }));
  const dialog = within(await screen.findByRole('dialog', { name: said('Position de « Kayak »') }));
  // jsdom lays out nothing: Fluent UI finds nothing to focus in the dialog, and hides it after a while.
  await userEvent.click(field(dialog));
  return dialog;
}

async function press(where: Pick<Dialog, 'getByRole'>, name: string) {
  await userEvent.click(where.getByRole('button', { name }));
}

async function typeCoordinates(dialog: Dialog, text: string) {
  await userEvent.clear(field(dialog));
  await userEvent.type(field(dialog), text);
  await press(dialog, 'Enregistrer');
}

describe('WishPositionDialog', () => {
  it.each([WishKind.UNSPECIFIED, WishKind.TIME, WishKind.TRANSPORT, WishKind.THEME])(
    'offers no position to a wish of another type (%i)',
    async (kind) => {
      const { server } = serverWithKayak({ kind });
      renderTrips(server, <TripWishes tripId={TRIP_ID} />);
      expect((await card()).queryByRole('button', { name: /position/ })).toBeNull();
    },
  );

  it.each([WishStatus.NEW, WishStatus.TO_WORK_ON, WishStatus.SELECTED, WishStatus.REJECTED])(
    'gives the position clicked on the map once saved, whatever the status of the wish (%i)',
    async (status) => {
      const { server, kayak } = serverWithKayak({ status });
      const dialog = await openPosition(server);
      expect(dialog.getByText(/Tout le groupe verra cette position/)).toBeTruthy();
      await dialog.findByTestId('map');
      expect(dialog.queryByTestId('marker')).toBeNull();

      await press(dialog, 'Click on the map');
      expect(dialog.getByTestId('marker').dataset.point).toBe('47.5622, -2.8371');
      expect(field(dialog).value).toBe('47.5622, -2.8371');
      expect(kayak.position).toBeUndefined();

      await press(dialog, 'Enregistrer');
      await waitFor(() => {
        expect(kayak.position).toEqual({ latitude: 47.5622, longitude: -2.8371 });
      });
      expect(await screen.findByText('Voir la position')).toBeTruthy();
    },
  );

  it('gives the position pasted, and brings the map there', async () => {
    const { server, kayak } = serverWithKayak({ position: { latitude: 1, longitude: 2 } });
    const dialog = await openPosition(server);
    const map = await dialog.findByTestId('map');
    expect(map.dataset.start).toBe('1, 2');

    await typeCoordinates(dialog, '0, -180');

    await waitFor(() => {
      expect(map.dataset.goTo).toBe('0, -180');
    });
    expect(kayak.position).toEqual({ latitude: 0, longitude: -180 });
    expect(dialog.getByTestId('marker').dataset.point).toBe('0, -180');
  });

  it('brings the map to the place searched, then never back there', async () => {
    const { server, kayak } = serverWithKayak();
    server.maps.places = [placeAt('Village A', 47.5, -2.75)];
    const dialog = await openPosition(server);
    const map = await dialog.findByTestId('map');
    await userEvent.type(dialog.getByRole('searchbox'), 'Village A{Enter}');
    await userEvent.click(await dialog.findByRole('button', { name: 'Village A' }));
    expect(map.dataset.goTo).toBe('47.5, -2.75');
    expect(dialog.queryByTestId('marker')).toBeNull();

    await typeCoordinates(dialog, '1, 2');
    await waitFor(() => {
      expect(map.dataset.goTo).toBe('1, 2');
    });

    await press(dialog, 'Click on the map');
    await press(dialog, 'Enregistrer');
    await waitFor(() => {
      expect(kayak.position).toEqual(CLICKED_POINT);
    });
    await typeCoordinates(dialog, '95, 10');
    expect(await dialog.findByText(/la latitude va de -90 à 90/)).toBeTruthy();
    expect(map.dataset.goTo).toBe('1, 2');
  });

  it('takes nothing else while a position is being saved, rather than losing it', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openPosition(server);
    await dialog.findByTestId('map');
    let answer: () => void = () => undefined;
    server.clients.wishes.giveWishPosition = vi.fn(
      () =>
        new Promise<never>((resolve) => {
          answer = () => {
            kayak.position = POSITION;
            resolve({} as never);
          };
        }),
    );
    await typeCoordinates(dialog, '47.5, -2.75');

    await press(dialog, 'Click on the map');
    await userEvent.type(field(dialog), '9');
    expect(field(dialog).value).toBe('47.5, -2.75');

    answer();
    await waitFor(() => {
      expect(dialog.getByTestId('marker').dataset.point).toBe('47.5, -2.75');
    });
  });

  it.each([
    ['', /Cliquez sur la carte ou collez des coordonnées/],
    ['Vannes', /Ce ne sont pas des coordonnées/],
    ['91, 0', /la latitude va de -90 à 90/],
  ])('says why it refuses « %s », and keeps what is typed', async (typed, reason) => {
    const { server, kayak } = serverWithKayak({ position: POSITION });
    const dialog = await openPosition(server);
    await userEvent.clear(field(dialog));
    if (typed !== '') {
      await userEvent.type(field(dialog), typed);
    }
    await press(dialog, 'Enregistrer');

    expect(await dialog.findByText(reason)).toBeTruthy();
    expect(field(dialog).value).toBe(typed);
    expect(kayak.position).toEqual(POSITION);
  });

  it('says that another member changed the type, and that the server does not answer', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openPosition(server);
    server.nextFailure = new ConnectError('Unavailable.', Code.Unavailable);
    await typeCoordinates(dialog, '1, 2');
    expect(await dialog.findByText(/serveur/)).toBeTruthy();
    expect(field(dialog).value).toBe('1, 2');

    kayak.kind = WishKind.THEME;
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(/un autre membre a peut-être changé le type/)).toBeTruthy();
    expect(field(dialog).value).toBe('1, 2');
  });

  it('works without a map: the coordinates can still be pasted', async () => {
    const { server, kayak } = serverWithKayak();
    server.maps.failure = refusal(Code.FailedPrecondition, 'MAPS_NOT_CONFIGURED');
    const dialog = await openPosition(server);
    expect(await dialog.findByText(/Ce serveur n’a pas de carte/)).toBeTruthy();

    await typeCoordinates(dialog, '47.5, -2.75');
    await waitFor(() => {
      expect(kayak.position).toEqual(POSITION);
    });
  });

  it('opens on the other wishes when this one has no position', async () => {
    const { server } = serverWithKayak();
    server.wishes.push(storedWish('w-a', TRIP_ID, 'Village A', { kind: WishKind.DESTINATION, position: POSITION }));
    const dialog = await openPosition(server);
    expect((await dialog.findByTestId('map')).dataset.start).toBe('47.5, -2.75');
    expect(dialog.queryByTestId('marker')).toBeNull();
  });

  it('opens the saved position in Google Maps, saying that Google will know it', async () => {
    const { server } = serverWithKayak({ position: POSITION });
    const dialog = await openPosition(server);
    const link = dialog.getByRole('link', { name: 'Ouvrir dans Google Maps' });
    expect(link.getAttribute('href')).toBe('https://www.google.com/maps/search/?api=1&query=47.5%2C%20-2.75');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(dialog.getByText('Google recevra cette position.')).toBeTruthy();
  });

  it('removes the position once confirmed', async () => {
    const { server, kayak } = serverWithKayak({ position: POSITION });
    const dialog = await openPosition(server);
    await press(dialog, 'Retirer la position');
    await press(dialog, 'Annuler');
    expect(kayak.position).toEqual(POSITION);

    await press(dialog, 'Retirer la position');
    expect(dialog.getByText('Retirer cette position pour tout le groupe ?')).toBeTruthy();
    await press(dialog, 'Retirer');
    await waitFor(() => {
      expect(dialog.queryByText('Retirer cette position pour tout le groupe ?')).toBeNull();
    });
    expect(kayak.position).toBeUndefined();
    expect(field(dialog).value).toBe('');
    expect(dialog.queryByRole('link', { name: 'Ouvrir dans Google Maps' })).toBeNull();
  });

  it('warns before leaving with a position that is not saved', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openPosition(server);
    await userEvent.type(field(dialog), '1, 2');
    await press(dialog, 'Fermer');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(field(dialog).value).toBe('1, 2');
    expect(kayak.position).toBeUndefined();
  });

  it('warns, before saving, that a new type removes the position', async () => {
    const { server, kayak } = serverWithKayak({ position: POSITION });
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await userEvent.click((await card()).getByRole('button', { name: 'Modifier' }));
    const form = within(screen.getByRole('form', { name: said('Modifier « Kayak »') }));
    const warning = /la sienne sera retirée/;

    await userEvent.selectOptions(form.getByRole('combobox'), 'Hébergement');
    expect(form.queryByText(warning)).toBeNull();
    await userEvent.selectOptions(form.getByRole('combobox'), 'Transport');
    expect(form.getByText(warning)).toBeTruthy();

    await press(form, 'Enregistrer');
    await waitFor(() => {
      expect(kayak.position).toBeUndefined();
    });
  });
});
