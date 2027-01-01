// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Backdrop, Code, ConnectError } from '@voyager/grpc-client';

import { SetAmbienceContext, type Ambience } from '../../app/ambience/ambienceContext';
import { collectionImage } from '../../app/ambience/backdropCollection';
import { dataUrl } from './dataUrl';
import type * as PrepareImageModule from './prepareImage';
import { ImageRefusedError, prepareImage } from './prepareImage';
import { bytesOf } from './testing/fakeImages';
import { fakeTripsServer, refusal, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { said } from './testing/said';
import { openTripSettings } from './testing/openTripPanel';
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
    .mockImplementation((file) => {
      const { name } = file as File;
      return Promise.resolve({ image: bytesOf(name), thumbnail: bytesOf(`small ${name}`) });
    });
});

/** What the window gets for an image of the collection. */
const shownCollection = (backdrop: Backdrop, presence: number) => ({ image: collectionImage(backdrop), presence });
const SEA = shownCollection(Backdrop.SEA, 60);

function serverWithTrip(): FakeTripsServer {
  const server = fakeTripsServer();
  const profile = withProfile(server);
  server.trips.push({
    id: '0190a0a0-0000-7000-8000-0000000000d1',
    name: 'Bretagne',
    createdByMe: true,
    travelerIds: [profile.id],
  });
  return server;
}

/** Opens the trip; `shown` gives the ambience the window has now. */
async function openTrip(server: FakeTripsServer, isShown = true) {
  const setAmbience = vi.fn<(ambience: Ambience | undefined) => void>();
  const page = (shown: boolean) => (
    <SetAmbienceContext.Provider value={setAmbience}>
      <TripsPage isShown={shown} />
    </SetAmbienceContext.Provider>
  );
  renderTrips(server, page(isShown));
  await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir' }));
  await screen.findByRole('heading', { level: 1, name: 'Bretagne' });
  return { shown: () => setAmbience.mock.lastCall?.[0] };
}

async function openAmbience() {
  await openTripSettings();
  const form = within(screen.getByRole('form', { name: 'Ambiance', hidden: true }));
  return {
    choose: (name: string) => userEvent.click(form.getByRole('radio', { name: said(name), hidden: true })),
    isChosen: (name: string) => form.getByRole<HTMLInputElement>('radio', { name: said(name), hidden: true }).checked,
    setPresence: (presence: number) => {
      fireEvent.change(form.getByRole('slider', { hidden: true }), { target: { value: String(presence) } });
    },
    click: (name: string) => userEvent.click(form.getByRole('button', { name, hidden: true })),
    add: (name: string) =>
      userEvent.upload(form.getByLabelText(/Ajouter une image à vous/), new File([name], name), { applyAccept: false }),
    form,
  };
}

const picture = (id: string) => ({ id, image: bytesOf(id), thumbnail: bytesOf(`small ${id}`) });
/** What the window gets for a picture of the group. */
const shownPicture = (id: string, content: string, presence: number) => ({
  image: { id, url: dataUrl(bytesOf(content), 'image/webp') },
  presence,
});

async function confirmRemoval(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: said(`Retirer : ${name}`), hidden: true }));
  const dialog = within(await screen.findByRole('alertdialog', { hidden: true }));
  expect(dialog.getByText(/supprimée pour tout le groupe, définitivement/)).toBeTruthy();
  await userEvent.click(dialog.getByRole('button', { name: 'Retirer', hidden: true }));
}

describe('the ambience of a trip', () => {
  it('starts with the sea, and is that of the window while the trip is open', async () => {
    const { shown } = await openTrip(serverWithTrip());
    expect(shown()).toEqual(SEA);

    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    expect(shown()).toBeUndefined();
  });

  it('leaves the window alone behind another tab', async () => {
    const { shown } = await openTrip(serverWithTrip(), false);

    expect(shown()).toBeUndefined();
  });

  it('shows a choice at once, and gives it to the group once it is saved', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();

    await ambience.choose('Montagne');
    ambience.setPresence(80);
    expect(shown()).toEqual(shownCollection(Backdrop.MOUNTAIN, 80));
    expect(server.trips[0]?.ambience).toBeUndefined();

    await ambience.click('Enregistrer');
    expect(server.trips[0]?.ambience).toMatchObject({ backdrop: Backdrop.MOUNTAIN, presence: 80 });
    expect(shown()).toEqual(shownCollection(Backdrop.MOUNTAIN, 80));
    expect(ambience.isChosen('Montagne')).toBe(true);
  });

  it('goes back to what is saved with "Annuler"', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();

    await ambience.choose('Montagne');
    await ambience.click('Annuler');

    expect(shown()).toEqual(SEA);
    expect(ambience.isChosen('Mer')).toBe(true);
    expect(server.trips[0]?.ambience).toBeUndefined();
  });

  it('chooses nothing by going back to what is saved, and then follows another member', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.choose('Montagne');
    await ambience.choose('Mer');

    const [trip] = server.trips;
    if (trip !== undefined) {
      trip.ambience = { backdrop: Backdrop.CITY, presence: 40 };
    }
    // Another change in the settings reads the trip again.
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom du voyage', hidden: true }), ' 2027');
    await userEvent.click(screen.getByRole('button', { name: 'Renommer', hidden: true }));

    await expect.poll(shown).toEqual(shownCollection(Backdrop.CITY, 40));
    expect(ambience.isChosen('Ville')).toBe(true);
  });

  it('asks before the settings close with a choice that is not saved, then gives it up', async () => {
    const { shown } = await openTrip(serverWithTrip());
    const ambience = await openAmbience();
    await ambience.choose('Montagne');

    await userEvent.click(screen.getByRole('button', { name: 'Fermer', hidden: true }));
    expect(shown()).toEqual(shownCollection(Backdrop.MOUNTAIN, 60));

    await userEvent.click(screen.getByRole('button', { name: /sans envoyer/i, hidden: true }));
    expect(shown()).toEqual(SEA);
  });

  it('keeps the choice on screen when the server refuses it', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.choose('Montagne');
    server.nextFailure = refusal(Code.InvalidArgument, 'BACKDROP_MALFORMED');

    await ambience.click('Enregistrer');

    expect(await ambience.form.findByText(/Le serveur ne connaît pas cette image/)).toBeTruthy();
    expect(shown()).toEqual(shownCollection(Backdrop.MOUNTAIN, 60));
  });
});

describe('the pictures of the group', () => {
  it('adds one for the group at once, shows it, and puts it behind the trip once saved', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    expect(ambience.form.getByText(/Dès que vous la choisissez, tout le groupe peut la voir/)).toBeTruthy();

    await ambience.add('plage.jpg');

    await vi.waitFor(() => {
      expect(ambience.isChosen('Image 1 du groupe')).toBe(true);
    });
    const [added] = server.trips[0]?.pictures ?? [];
    expect(added).toMatchObject({ image: bytesOf('plage.jpg'), thumbnail: bytesOf('small plage.jpg') });
    expect(shown()).toEqual(shownPicture(added?.id ?? '', 'plage.jpg', 60));
    expect(server.trips[0]?.ambience).toBeUndefined();

    await ambience.click('Enregistrer');
    expect(server.trips[0]?.ambience).toMatchObject({ pictureId: added?.id, presence: 60 });
  });

  it('changes nothing else of the ambience while one is being added', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    let finish: (() => void) | undefined;
    vi.mocked(prepareImage).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => {
            resolve({ image: bytesOf('plage.jpg'), thumbnail: bytesOf('small') });
          };
        }),
    );
    ambience.setPresence(80);

    await ambience.add('plage.jpg');
    expect(await ambience.form.findByText(/^Ajout de l’image/)).toBeTruthy();
    ambience.setPresence(20);
    await ambience.click('Annuler');
    await ambience.click('Enregistrer');
    expect(shown()).toEqual(shownCollection(Backdrop.SEA, 80));
    finish?.();

    await vi.waitFor(() => {
      expect(shown()).toEqual(shownPicture(server.trips[0]?.pictures?.[0]?.id ?? '', 'plage.jpg', 80));
    });
    expect(server.trips[0]?.ambience).toBeUndefined();
  });

  it('adds it once when the answer is lost and the user tries again', async () => {
    const server = serverWithTrip();
    const { tripPictures } = server.clients;
    const addTripPicture = tripPictures.addTripPicture.bind(tripPictures);
    vi.spyOn(tripPictures, 'addTripPicture').mockImplementationOnce(async (request) => {
      await addTripPicture(request);
      throw new ConnectError('lost', Code.Unavailable);
    });
    await openTrip(server);
    const ambience = await openAmbience();

    await ambience.add('plage.jpg');
    expect(await ambience.form.findByText(/ne répond pas/)).toBeTruthy();
    // Read again after the failure, the list already has it.
    await ambience.form.findByRole('radio', { name: said('Image 1 du groupe'), hidden: true });
    await ambience.click('Réessayer');

    await vi.waitFor(() => {
      expect(ambience.isChosen('Image 1 du groupe')).toBe(true);
    });
    expect(ambience.form.getAllByRole('radio', { name: said(/du groupe$/), hidden: true })).toHaveLength(1);
    expect(server.trips[0]?.pictures).toHaveLength(1);
  });

  it('keeps the picture when the user goes back to the collection', async () => {
    const server = serverWithTrip();
    Object.assign(server.trips[0] ?? {}, {
      pictures: [picture('p1')],
      ambience: { backdrop: Backdrop.SEA, pictureId: 'p1', presence: 40 },
    });
    const { shown } = await openTrip(server);
    await vi.waitFor(() => {
      expect(shown()).toEqual(shownPicture('p1', 'p1', 40));
    });
    const ambience = await openAmbience();
    await vi.waitFor(() => {
      expect(ambience.isChosen('Image 1 du groupe')).toBe(true);
    });
    expect(ambience.isChosen('Mer')).toBe(false);

    await ambience.choose('Mer');
    await ambience.click('Enregistrer');

    expect(server.trips[0]?.ambience).toMatchObject({ backdrop: Backdrop.SEA, pictureId: '', presence: 40 });
    expect(server.trips[0]?.pictures).toHaveLength(1);
  });

  it('removes the one behind the trip once confirmed, and the sea comes back', async () => {
    const server = serverWithTrip();
    Object.assign(server.trips[0] ?? {}, {
      pictures: [picture('p1'), picture('p2')],
      ambience: { backdrop: Backdrop.SEA, pictureId: 'p2', presence: 40 },
    });
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();

    await confirmRemoval('Image 2 du groupe');

    await vi.waitFor(() => {
      expect(shown()).toEqual(shownCollection(Backdrop.SEA, 40));
    });
    expect(ambience.isChosen('Mer')).toBe(true);
    expect(server.trips[0]?.pictures).toEqual([picture('p1')]);
  });

  it('gives up the choice of a picture that is removed before it is saved', async () => {
    const server = serverWithTrip();
    Object.assign(server.trips[0] ?? {}, { pictures: [picture('p1')] });
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.form.findByRole('radio', { name: said('Image 1 du groupe'), hidden: true });
    await ambience.choose('Image 1 du groupe');

    await confirmRemoval('Image 1 du groupe');

    await vi.waitFor(() => {
      expect(shown()).toEqual(SEA);
    });
  });

  it('takes a picture another member already removed for removed', async () => {
    const server = serverWithTrip();
    const [trip] = server.trips;
    Object.assign(trip ?? {}, { pictures: [picture('p1')] });
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.form.findByRole('radio', { name: said('Image 1 du groupe'), hidden: true });
    await ambience.choose('Image 1 du groupe');
    Object.assign(trip ?? {}, { pictures: [] });

    await confirmRemoval('Image 1 du groupe');

    await vi.waitFor(() => {
      expect(screen.queryByRole('alertdialog', { hidden: true })).toBeNull();
    });
    expect(shown()).toEqual(SEA);
  });

  it('says that another member removed the picture being chosen, and goes back to what is saved', async () => {
    const server = serverWithTrip();
    const [trip] = server.trips;
    Object.assign(trip ?? {}, { pictures: [picture('p1')] });
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.form.findByRole('radio', { name: said('Image 1 du groupe'), hidden: true });
    await ambience.choose('Image 1 du groupe');
    Object.assign(trip ?? {}, { pictures: [] });

    await ambience.click('Enregistrer');

    expect(await ambience.form.findByText(/Cette image n’existe plus/)).toBeTruthy();
    expect(shown()).toEqual(SEA);
    await vi.waitFor(() => {
      expect(ambience.form.queryByRole('radio', { name: said('Image 1 du groupe'), hidden: true })).toBeNull();
    });
  });

  it('stays plain when the picture behind the trip cannot be read', async () => {
    const server = serverWithTrip();
    Object.assign(server.trips[0] ?? {}, {
      ambience: { backdrop: Backdrop.SEA, pictureId: 'gone', presence: 40 },
    });
    const { shown } = await openTrip(server);

    await vi.waitFor(() => {
      expect(shown()).toEqual({ image: undefined, presence: 40 });
    });
  });

  it('says why an image cannot be added', async () => {
    const server = serverWithTrip();
    Object.assign(server.trips[0] ?? {}, { pictures: ['p1', 'p2', 'p3', 'p4', 'p5'].map(picture) });
    await openTrip(server);
    const ambience = await openAmbience();

    vi.mocked(prepareImage).mockRejectedValueOnce(new ImageRefusedError('heic'));
    await ambience.add('photo.heic');
    expect(await ambience.form.findByText(/format HEIC/)).toBeTruthy();

    await ambience.add('plage.jpg');
    expect(await ambience.form.findByText(/déjà cinq images du groupe/)).toBeTruthy();
    expect(server.trips[0]?.pictures).toHaveLength(5);
  });
});
