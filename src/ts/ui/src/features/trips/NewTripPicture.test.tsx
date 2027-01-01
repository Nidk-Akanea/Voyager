// @vitest-environment jsdom
// An image of the user's own on "On part où ?" (spec docs/specs/projet-accueil.md, "Nouveau voyage", rules 1, 5 and 6).
import { fireEvent, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { Backdrop, Code, ConnectError } from '@voyager/grpc-client';

import { SetAmbienceContext, type Ambience } from '../../app/ambience/ambienceContext';
import { collectionImage } from '../../app/ambience/backdropCollection';
import { dataUrl } from './dataUrl';
import type * as PrepareImageModule from './prepareImage';
import { ImageRefusedError, prepareImage, type PreparedImage } from './prepareImage';
import { bytesOf } from './testing/fakeImages';
import { ProfileGate } from './ProfileGate';
import { fakeTripsServer, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { renderTrips } from './testing/renderTrips';
import { TripsPage } from './TripsPage';

// jsdom draws no image: prepareImage.test.ts tests it apart. Each file prepares into bytes that name it.
vi.mock('./prepareImage', async (importOriginal) => ({
  ...(await importOriginal<typeof PrepareImageModule>()),
  prepareImage: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(prepareImage)
    .mockReset()
    .mockImplementation((file) => Promise.resolve(prepared((file as File).name)));
});

const prepared = (name: string): PreparedImage => ({ image: bytesOf(name), thumbnail: bytesOf(`small ${name}`) });
const urlOf = (name: string) => dataUrl(bytesOf(name), 'image/webp');

/** "On part où ?", in a group without a trip. */
async function openNewTrip(prepareServer: (server: FakeTripsServer) => void = () => undefined) {
  const server = fakeTripsServer();
  withProfile(server);
  prepareServer(server);
  const setAmbience = vi.fn<(ambience: Ambience | undefined) => void>();
  renderTrips(
    server,
    <SetAmbienceContext.Provider value={setAmbience}>
      <ProfileGate>
        <TripsPage />
      </ProfileGate>
    </SetAmbienceContext.Provider>,
  );
  await userEvent.click(await screen.findByRole('button', { name: /^(Nouveau voyage|Votre image…)$/ }));
  await screen.findByRole('button', { name: 'Votre image…' });
  return { server, image: () => setAmbience.mock.lastCall?.[0]?.image };
}

const pick = (name: string) =>
  userEvent.upload(
    screen.getByLabelText('Votre image', { selector: 'input[type=file]' }),
    new File(['content'], name, { type: 'image/jpeg' }),
  );
const ownImage = () => screen.findByRole<HTMLInputElement>('radio', { name: 'Votre image' });
const create = () => userEvent.type(screen.getByRole('textbox', { name: 'Nom du voyage' }), 'Écrins{Enter}');
const opened = () => screen.findByRole('heading', { level: 1, name: 'Écrins' });

describe('an image of my own for a new trip', () => {
  it('goes behind the window at once, and behind the trip once it is created', async () => {
    const { server, image } = await openNewTrip();

    await pick('summit.jpg');
    expect((await ownImage()).checked).toBe(true);
    expect(image()).toMatchObject({ url: urlOf('summit.jpg') });
    // Nothing leaves the computer before "Créer".
    expect(server.trips).toHaveLength(0);

    await create();

    await opened();
    const [trip] = server.trips;
    expect(trip?.pictures).toHaveLength(1);
    expect(trip?.ambience?.pictureId).toBe(trip?.pictures?.[0]?.id);
    expect(image()).toMatchObject({ url: urlOf('summit.jpg') });
  });

  it('stays out of the trip when I go back to the collection, and can be chosen again', async () => {
    const { server, image } = await openNewTrip();
    await pick('summit.jpg');
    await ownImage();

    await userEvent.click(screen.getByRole('radio', { name: 'Désert' }));
    expect(image()).toBe(collectionImage(Backdrop.DESERT));
    await userEvent.click(await ownImage());
    expect(image()).toMatchObject({ url: urlOf('summit.jpg') });
    await userEvent.click(screen.getByRole('radio', { name: 'Désert' }));
    await create();

    await opened();
    expect(server.trips[0]).toMatchObject({ ambience: { backdrop: Backdrop.DESERT } });
    expect(server.trips[0]?.pictures ?? []).toHaveLength(0);
  });

  it('can be changed for another', async () => {
    const { server, image } = await openNewTrip();
    await pick('summit.jpg');
    await ownImage();

    await pick('lake.jpg');
    await vi.waitFor(() => {
      expect(image()).toMatchObject({ url: urlOf('lake.jpg') });
    });
    await create();

    await opened();
    expect(server.trips[0]?.pictures).toMatchObject([{ image: bytesOf('lake.jpg') }]);
  });

  it('does not take the place of an image chosen while it was being reduced', async () => {
    let finish: (ready: PreparedImage) => void = () => undefined;
    vi.mocked(prepareImage).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { server, image } = await openNewTrip();
    await pick('summit.jpg');
    await screen.findByRole('button', { name: 'Préparation…' });
    // Not without the image the user is waiting for.
    await create();
    expect(server.trips).toHaveLength(0);

    await userEvent.click(screen.getByRole('radio', { name: 'Ville' }));
    finish(prepared('summit.jpg'));

    expect(await screen.findByRole('button', { name: 'Votre image…' })).toBeTruthy();
    expect(image()).toBe(collectionImage(Backdrop.CITY));
  });

  it('says why a file is refused, and keeps the image chosen before', async () => {
    vi.mocked(prepareImage).mockRejectedValue(new ImageRefusedError('not-accepted'));
    const { image } = await openNewTrip();

    await pick('notes.txt.jpg');

    expect(await screen.findByText('Ce fichier n’est pas une image JPEG, PNG ou WebP.')).toBeTruthy();
    expect(image()).toBe(collectionImage(Backdrop.SEA));
  });

  it('is sent again when the trip was created without it, and the trip is created once', async () => {
    const { server } = await openNewTrip();
    vi.mocked(server.clients.tripPictures.addTripPicture).mockRejectedValueOnce(
      new ConnectError('down', Code.Unavailable),
    );
    await pick('summit.jpg');
    await ownImage();

    await create();
    expect(await screen.findByText(/Le voyage est créé, mais votre image/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    await opened();
    expect(server.trips).toHaveLength(1);
    expect(server.trips[0]?.pictures).toHaveLength(1);
  });

  it.each([
    ['the answer for the image', (server: FakeTripsServer) => server.clients.tripPictures.addTripPicture],
    ['the answer for the ambience', (server: FakeTripsServer) => server.clients.trips.changeTripAmbience],
  ])('is there once when %s is lost and it is sent again', async (_, callOf) => {
    const { server } = await openNewTrip();
    const call = callOf(server) as unknown as Mock<(request: object) => Promise<unknown>>;
    const done = call.getMockImplementation();
    call.mockImplementationOnce(async (request) => {
      await done?.(request);
      throw new ConnectError('lost', Code.Unavailable);
    });
    await pick('summit.jpg');
    await ownImage();
    await create();

    await userEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));

    await opened();
    expect(server.trips).toHaveLength(1);
    expect(server.trips[0]?.pictures).toHaveLength(1);
    expect(server.trips[0]?.ambience?.pictureId).toBe(server.trips[0]?.pictures?.[0]?.id);
  });

  it('can still be sent again when the server no longer answers anything', async () => {
    const { server } = await openNewTrip();
    const down = () => Promise.reject(new ConnectError('down', Code.Unavailable));
    await pick('summit.jpg');
    await ownImage();
    vi.mocked(server.clients.tripPictures.addTripPicture).mockImplementationOnce(() => {
      vi.mocked(server.clients.travelers.listMyTravelers).mockImplementation(down);
      vi.mocked(server.clients.trips.listTrips).mockImplementation(down);
      return down();
    });
    const readBefore = vi.mocked(server.clients.travelers.listMyTravelers).mock.calls.length;

    await create();
    await screen.findByText(/Le voyage est créé, mais votre image/);
    await vi.waitFor(() => {
      expect(vi.mocked(server.clients.travelers.listMyTravelers).mock.calls.length).toBeGreaterThan(readBefore);
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    await opened();
    expect(server.trips[0]?.pictures).toHaveLength(1);
  });

  it('cannot be lost by going back while it is sent', async () => {
    const { server } = await openNewTrip(({ trips }) => {
      trips.push({ id: 't1', name: 'Rome', createdByMe: true, travelerIds: [] });
    });
    let fail: (error: Error) => void = () => undefined;
    vi.mocked(server.clients.tripPictures.addTripPicture).mockReturnValueOnce(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    await pick('summit.jpg');
    await ownImage();
    await create();
    await screen.findByText(/Envoi de votre image/);

    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    expect(screen.getByText(/Envoi de votre image/)).toBeTruthy();

    fail(new ConnectError('down', Code.Unavailable));
    await screen.findByText(/Le voyage est créé, mais votre image/);
    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    expect(await screen.findByRole('listitem', { name: 'Écrins' })).toBeTruthy();
  });

  it('leaves the keyboard where it was once it is ready', async () => {
    await openNewTrip();
    screen.getByRole('button', { name: 'Votre image…' }).focus();

    // As the window of the system does: the focus stays on the button that opened it.
    fireEvent.change(screen.getByLabelText('Votre image', { selector: 'input[type=file]' }), {
      target: { files: [new File(['content'], 'summit.jpg', { type: 'image/jpeg' })] },
    });

    await ownImage();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Changer' }));
  });

  it('says so when the file can no longer be read', async () => {
    vi.mocked(prepareImage).mockRejectedValue(new DOMException('gone', 'NotReadableError'));
    await openNewTrip();

    await pick('summit.jpg');

    expect(
      await screen.findByText(
        'Ce fichier ne peut plus être lu : il a peut-être été déplacé ou changé. Choisissez-le à nouveau.',
      ),
    ).toBeTruthy();
  });

  it('can be left out when it cannot be sent', async () => {
    const { server, image } = await openNewTrip();
    vi.mocked(server.clients.tripPictures.addTripPicture).mockRejectedValue(new ConnectError('down', Code.Unavailable));
    await pick('summit.jpg');
    await ownImage();
    await create();

    await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir sans l’image' }));

    await opened();
    expect(image()).toBe(collectionImage(Backdrop.SEA));
  });
});
