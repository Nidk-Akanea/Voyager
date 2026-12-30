// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';

import { Code, ConnectError, TripFileVolumeSchema, WishStatus } from '@voyager/grpc-client';

import type * as PrepareImageModule from './prepareImage';
import { ImageRefusedError, prepareImage } from './prepareImage';
import { bytesOf, imageOf, type StoredImage } from './testing/fakeImages';
import { FORMER_MEMBER } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { storedWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

// jsdom draws nothing: prepareImage.test.ts tests it apart.
vi.mock('./prepareImage', async (importOriginal) => ({
  ...(await importOriginal<typeof PrepareImageModule>()),
  prepareImage: vi.fn(),
}));

const TRIP_ID = 't1';

/** A trip with one wish, the kayak, not classed yet. */
function serverWithKayak(images: StoredImage[] = [], status = WishStatus.NEW) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak = storedWish('w-kayak', TRIP_ID, 'Kayak', { images, status });
  server.wishes.push(kayak);
  return { server, kayak };
}

async function card() {
  return within(await screen.findByRole('listitem', { name: 'Kayak' }));
}

/** Shows the wishes, and opens the images of the kayak. */
async function openImages(server: FakeTripsServer) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await userEvent.click((await card()).getByRole('button', { name: said(/^(Ajouter une image|Images)/) }));
  return within(await screen.findByRole('dialog', { name: said('Images de « Kayak »') }));
}

type Dialog = Awaited<ReturnType<typeof openImages>>;

/** Each file prepares into bytes that name it. */
function fileNamed(name: string) {
  return new File([name], name, { type: 'image/jpeg' });
}

async function choose(dialog: Dialog, ...names: readonly string[]) {
  await userEvent.upload(dialog.getByLabelText(/Ajouter des images/), names.map(fileNamed), { applyAccept: false });
}

async function press(where: Pick<Dialog, 'getByRole'>, name: string | RegExp) {
  await userEvent.click(where.getByRole('button', { name: said(name) }));
}

async function openLarge(dialog: Dialog, name: string) {
  await press(dialog, `Voir en grand : ${name}`);
  return within(dialog.getByRole('group', { name: 'Image en grand' }));
}

function upload(dialog: Dialog, name: string) {
  return within(dialog.getByRole('listitem', { name }));
}

/** The next image sent waits until it is released, then goes to the server. */
function holdNextUpload(server: FakeTripsServer) {
  const add = vi.mocked(server.clients.wishImages.addWishImage);
  const send = add.getMockImplementation();
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  add.mockImplementationOnce(async (request, options) => {
    await released;
    if (send === undefined) {
      throw new Error('The fake server has no answer.');
    }
    return send(request, options);
  });
  return { release };
}

const three = () => [imageOf('i1', { caption: 'La plage' }), imageOf('i2'), imageOf('i3', { caption: 'Le port' })];

beforeEach(() => {
  vi.mocked(prepareImage).mockReset();
  vi.mocked(prepareImage).mockImplementation((file) => {
    const { name } = file as File;
    return Promise.resolve({ image: bytesOf(name), thumbnail: bytesOf(`small ${name}`) });
  });
});

describe('WishImagesDialog', () => {
  it.each([WishStatus.NEW, WishStatus.TO_WORK_ON, WishStatus.SELECTED, WishStatus.REJECTED])(
    'adds an image, which the card counts without showing it, whatever the status of the wish (%i)',
    async (status) => {
      const { server, kayak } = serverWithKayak([], status);
      const dialog = await openImages(server);
      expect(dialog.getByText(said(/Tout le groupe les verra : n’ajoutez ni pièce d’identité/))).toBeTruthy();
      expect(dialog.getByText(said(/L’original n’est pas gardé/))).toBeTruthy();

      await choose(dialog, 'plage.jpg');

      expect(await dialog.findByRole('button', { name: said('Voir en grand : Image 1 sur 1') })).toBeTruthy();
      expect(kayak.images).toMatchObject([{ image: bytesOf('plage.jpg'), thumbnail: bytesOf('small plage.jpg') }]);
      await waitFor(() => {
        expect(dialog.queryByRole('listitem', { name: 'plage.jpg' })).toBeNull();
      });
      await press(dialog, 'Fermer');
      expect((await card()).getByText(said('Images (1)'))).toBeTruthy();
      expect((await card()).queryByRole('img')).toBeNull();
    },
  );

  it('adds several files in the order they were chosen, and says which one is refused and why', async () => {
    const { server, kayak } = serverWithKayak();
    vi.mocked(prepareImage).mockImplementation((file) => {
      const { name } = file as File;
      return name.endsWith('.heic')
        ? Promise.reject(new ImageRefusedError('heic'))
        : Promise.resolve({ image: bytesOf(name), thumbnail: bytesOf(name) });
    });
    const dialog = await openImages(server);

    await choose(dialog, 'a.jpg', 'b.heic', 'c.jpg');

    await waitFor(() => {
      expect(kayak.images.map(({ image }) => new TextDecoder().decode(image))).toEqual(['a.jpg', 'c.jpg']);
    });
    const refused = upload(dialog, 'b.heic');
    expect(await refused.findByText(said(/format HEIC.*Pour l’obtenir en JPEG/))).toBeTruthy();
    expect(refused.queryByRole('button', { name: 'Réessayer' })).toBeNull();
    await press(refused, 'Retirer de la liste');
    expect(dialog.queryByRole('listitem', { name: 'b.heic' })).toBeNull();
    expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: said('Image 1 sur 2') }));
  });

  it.each([
    ['too-heavy', /dépasse 50 Mo/],
    ['not-accepted', /n’est pas une image JPEG, PNG ou WebP/],
    ['unreadable', /ne peut pas être lue/],
  ] as const)('explains the refusal of a file (%s)', async (reason, message) => {
    const { server, kayak } = serverWithKayak();
    vi.mocked(prepareImage).mockRejectedValue(new ImageRefusedError(reason));
    const dialog = await openImages(server);

    await choose(dialog, 'plage.jpg');

    expect(await dialog.findByText(said(message))).toBeTruthy();
    expect(kayak.images).toEqual([]);
  });

  it('adds a pasted image, and leaves a pasted text alone', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openImages(server);

    fireEvent.paste(document.body, { clipboardData: { files: [] } });
    fireEvent.paste(document.body, { clipboardData: { files: [fileNamed('image.png'), fileNamed('port.jpg')] } });

    // A copied image has no name of its own; a copied file has one.
    expect(dialog.getByRole('listitem', { name: 'Image collée' })).toBeTruthy();
    expect(dialog.getByRole('listitem', { name: 'port.jpg' })).toBeTruthy();
    await waitFor(() => {
      expect(kayak.images).toHaveLength(2);
    });
  });

  it('shows the image as added when only the answer was lost', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openImages(server);
    server.loseNextAnswer = true;

    await choose(dialog, 'plage.jpg');

    expect(await dialog.findByRole('button', { name: said('Voir en grand : Image 1 sur 1') })).toBeTruthy();
    await waitFor(() => {
      expect(dialog.queryByRole('listitem', { name: 'plage.jpg' })).toBeNull();
    });
    expect(kayak.images).toHaveLength(1);

    // Once removed, it does not come back as one to send again.
    const viewer = await openLarge(dialog, 'Image 1 sur 1');
    await press(viewer, 'Retirer l’image');
    await press(viewer, 'Retirer');
    await waitFor(() => {
      expect(dialog.queryByRole('group', { name: 'Image en grand' })).toBeNull();
    });
    expect(dialog.queryByRole('listitem')).toBeNull();
  });

  it('sends the image again when the server did not answer, without choosing it again', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openImages(server);
    server.nextFailure = new ConnectError('No server.', Code.Unavailable);

    await choose(dialog, 'plage.jpg');
    expect(await dialog.findByText(said(/ne répond pas/))).toBeTruthy();
    const sent = holdNextUpload(server);
    await press(upload(dialog, 'plage.jpg'), 'Réessayer');
    // The button is gone: the keys keep working in the dialog.
    expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: 'plage.jpg' }));
    sent.release();

    await waitFor(() => {
      expect(dialog.queryByRole('listitem', { name: 'plage.jpg' })).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: said('Image 1 sur 1') }));
    });
    expect(kayak.images).toHaveLength(1);
    expect(prepareImage).toHaveBeenCalledOnce();
  });

  it.each([
    ['TOO_MANY_IMAGES', Code.FailedPrecondition, /a déjà dix images/],
    ['NO_ROOM_LEFT', Code.FailedPrecondition, /plus de place pour les fichiers de ce voyage/],
    ['WISH_NOT_FOUND', Code.NotFound, /Cette envie n’existe plus/],
  ])('explains the refusal %s', async (reason, code, message) => {
    const { server } = serverWithKayak();
    const dialog = await openImages(server);
    server.nextFailure = refusal(code, reason);

    await choose(dialog, 'plage.jpg');

    expect(await dialog.findByText(said(message))).toBeTruthy();
  });

  it('gives up an image being sent, then adds the next one', async () => {
    const { server, kayak } = serverWithKayak();
    let signal: AbortSignal | undefined;
    vi.mocked(server.clients.wishImages.addWishImage).mockImplementationOnce((_, options) => {
      signal = options?.signal;
      return new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => {
          reject(new ConnectError('Given up.', Code.Canceled));
        });
      });
    });
    const dialog = await openImages(server);
    await choose(dialog, 'a.jpg', 'b.jpg');
    expect(await upload(dialog, 'a.jpg').findByText('Envoi en cours')).toBeTruthy();
    expect(upload(dialog, 'b.jpg').getByText('En attente')).toBeTruthy();

    await press(upload(dialog, 'a.jpg'), 'Abandonner');

    expect(signal?.aborted).toBe(true);
    await waitFor(() => {
      expect(kayak.images).toMatchObject([{ image: bytesOf('b.jpg') }]);
    });
    expect(dialog.queryByText(said(/a échoué/))).toBeNull();
  });

  it('asks before closing while an image is being sent, and gives it up', async () => {
    const { server } = serverWithKayak();
    let signal: AbortSignal | undefined;
    vi.mocked(server.clients.wishImages.addWishImage).mockImplementationOnce((_, options) => {
      signal = options?.signal;
      return new Promise(() => undefined);
    });
    const dialog = await openImages(server);
    await choose(dialog, 'a.jpg');
    await upload(dialog, 'a.jpg').findByText('Envoi en cours');

    await press(dialog, 'Fermer');
    expect(dialog.getByText(said(/Des fichiers sont en cours d’ajout/))).toBeTruthy();
    await press(dialog, 'Fermer et abandonner');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(signal?.aborted).toBe(true);
  });

  it('says before closing that both a caption and an image being sent would be lost', async () => {
    const { server } = serverWithKayak(three());
    const dialog = await openImages(server);
    holdNextUpload(server);
    await choose(dialog, 'a.jpg');
    const viewer = await openLarge(dialog, 'La plage');
    await press(viewer, 'Changer la légende');
    await userEvent.type(viewer.getByRole('textbox'), ' au matin');

    await press(dialog, 'Fermer');

    expect(dialog.getByText(said(/Un texte n’a pas été envoyé et des fichiers sont en cours d’ajout/))).toBeTruthy();
  });

  it('shows an image large, and the others with the buttons and the arrow keys', async () => {
    const { server } = serverWithKayak(three());
    const dialog = await openImages(server);

    const viewer = await openLarge(dialog, 'La plage');
    const image = await viewer.findByRole<HTMLImageElement>('img', { name: 'La plage' });
    expect(image.src).toBe(`data:image/webp;base64,${btoa('image i1')}`);
    expect(viewer.getByText(said(/^Vous, le 29 décembre 2026/))).toBeTruthy();
    expect(viewer.getByRole('button', { name: 'Précédente' }).getAttribute('aria-disabled')).toBe('true');

    await press(viewer, 'Suivante');
    expect(await viewer.findByRole('img', { name: said('Image 2 sur 3') })).toBeTruthy();
    await userEvent.keyboard('{ArrowRight}');
    expect(await viewer.findByRole('img', { name: 'Le port' })).toBeTruthy();
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}');
    expect(await viewer.findByRole('img', { name: said('Image 2 sur 3') })).toBeTruthy();
  });

  it('comes back to the thumbnail with the Escape key, then closes', async () => {
    const { server } = serverWithKayak(three());
    const dialog = await openImages(server);
    await openLarge(dialog, 'Le port');

    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: 'Le port' }));
    });
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('names a former member', async () => {
    const { server } = serverWithKayak([imageOf('i1', { author: FORMER_MEMBER })]);
    const dialog = await openImages(server);

    const viewer = await openLarge(dialog, 'Image 1 sur 1');

    expect(viewer.getByText(said(/^Ancien membre, le/))).toBeTruthy();
  });

  it('writes the caption, moves the cursor in it with the arrow keys, and says why it is refused', async () => {
    const { server, kayak } = serverWithKayak(three());
    const dialog = await openImages(server);
    const viewer = await openLarge(dialog, 'Image 2 sur 3');
    await press(viewer, 'Ajouter une légende');
    const field = viewer.getByRole('textbox', { name: 'Légende' });
    expect(document.activeElement).toBe(field);

    await userEvent.type(field, `${'a'.repeat(101)}{Enter}`);
    expect(await viewer.findByText(said(/dépasse 100 caractères/))).toBeTruthy();
    await userEvent.clear(field);
    await userEvent.type(field, 'marée basse{ArrowLeft}{Enter}');

    expect(await viewer.findByRole('img', { name: 'marée basse' })).toBeTruthy();
    expect(kayak.images[1]?.caption).toBe('marée basse');
    expect(viewer.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(dialog.getByRole('group', { name: 'Image en grand' }));
  });

  it('asks before closing with a caption that was not sent', async () => {
    const { server } = serverWithKayak(three());
    const dialog = await openImages(server);
    const viewer = await openLarge(dialog, 'La plage');
    await press(viewer, 'Changer la légende');
    await userEvent.type(viewer.getByRole('textbox'), ' au matin{Escape}');

    expect(dialog.getByText(said(/Un texte n’a pas été envoyé/))).toBeTruthy();
    await press(dialog, 'Continuer à écrire');

    expect(viewer.getByRole<HTMLInputElement>('textbox').value).toBe('La plage au matin');
  });

  it('removes an image once confirmed, and comes back to the others', async () => {
    const { server, kayak } = serverWithKayak(three());
    const dialog = await openImages(server);
    const viewer = await openLarge(dialog, 'La plage');

    await press(viewer, 'Retirer l’image');
    expect(viewer.getByText(said(/Vous ne pourrez pas la récupérer/))).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(kayak.images).toHaveLength(3);
    await press(viewer, 'Retirer l’image');
    await press(viewer, 'Retirer');

    expect(await dialog.findByRole('button', { name: said('Voir en grand : Image 1 sur 2') })).toBeTruthy();
    expect(kayak.images.map(({ id }) => id)).toEqual(['i2', 'i3']);
    expect(dialog.queryByText(said(/n’existe plus/))).toBeNull();
  });

  it('says that the image shown was removed by another member', async () => {
    const { server, kayak } = serverWithKayak(three());
    const dialog = await openImages(server);
    const viewer = await openLarge(dialog, 'La plage');
    await press(viewer, 'Changer la légende');
    kayak.images = kayak.images.slice(1);

    await userEvent.type(viewer.getByRole('textbox'), ' au matin{Enter}');

    expect(await viewer.findByText(said(/Cette image n’existe plus/))).toBeTruthy();
    expect(viewer.queryByRole('img')).toBeNull();
    await press(viewer, 'Toutes les images');
    expect(dialog.getAllByRole('listitem')).toHaveLength(2);
  });

  it('says when an image cannot be loaded, and loads it again', async () => {
    const { server } = serverWithKayak(three());
    const dialog = await openImages(server);
    await dialog.findAllByRole('button', { name: said(/Voir en grand/) });
    await waitFor(() => {
      expect(server.clients.wishImages.getWishImage).toHaveBeenCalledTimes(3);
    });
    server.nextFailure = new ConnectError('No server.', Code.Unavailable);

    const viewer = await openLarge(dialog, 'La plage');
    expect(await viewer.findByText(said(/ne répond pas/))).toBeTruthy();
    await press(viewer, /Réessayer/);
    expect(document.activeElement).toBe(dialog.getByRole('group', { name: 'Image en grand' }));

    expect(await viewer.findByRole('img', { name: 'La plage' })).toBeTruthy();
  });

  it('warns when little room is left in the trip', async () => {
    const { server } = serverWithKayak();
    const MEGABYTE = 1024n * 1024n;
    server.fileVolume = create(TripFileVolumeSchema, {
      usedBytes: 432n * MEGABYTE + 5n,
      maximumBytes: 500n * MEGABYTE,
      isNearlyFull: true,
    });

    const dialog = await openImages(server);

    expect(dialog.getByText(said(/occupent 432 Mo sur 500 Mo/))).toBeTruthy();
  });
});
