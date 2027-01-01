// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Code, ConnectError, TripFileVolumeSchema, type AttachmentSaving } from '@voyager/grpc-client';

import type * as PrepareImageModule from './prepareImage';
import { ImageRefusedError, prepareImage } from './prepareImage';
import type * as ReadPdfModule from './readPdf';
import { PdfRefusedError, readPdf } from './readPdf';
import { attachmentOf } from './testing/fakeAttachments';
import { bytesOf, imageOf } from './testing/fakeImages';
import { FORMER_MEMBER } from './testing/fakeQuestions';
import { refusal } from './testing/fakeTripsServer';
import { openWishPage, press, savePage, serverWithKayak, type Scope } from './testing/openWishPage';
import { said } from './testing/said';

// jsdom neither draws an image nor reads a file: prepareImage.test.ts and readPdf.test.ts test them apart.
vi.mock('./prepareImage', async (importOriginal) => ({
  ...(await importOriginal<typeof PrepareImageModule>()),
  prepareImage: vi.fn(),
}));
vi.mock('./readPdf', async (importOriginal) => ({
  ...(await importOriginal<typeof ReadPdfModule>()),
  readPdf: vi.fn(),
}));

/** Each file prepares into bytes that name it. */
const fileNamed = (name: string) => new File([name], name);

async function choose(page: Scope, label: RegExp, ...names: readonly string[]) {
  await userEvent.upload(page.getByLabelText(label), names.map(fileNamed), { applyAccept: false });
}
const chooseImages = (page: Scope, ...names: readonly string[]) => choose(page, /Ajouter des images/, ...names);
const choosePdfs = (page: Scope, ...names: readonly string[]) => choose(page, /Joindre des fichiers PDF/, ...names);
const item = (page: Scope, name: string) => within(page.getByRole('listitem', { name: said(name) }));

const three = () => [imageOf('i1', { caption: 'La plage' }), imageOf('i2'), imageOf('i3', { caption: 'Le port' })];
const two = () => [attachmentOf('prix'), attachmentOf('horaires', { byteCount: 12_000, author: FORMER_MEMBER })];

beforeEach(() => {
  vi.mocked(prepareImage)
    .mockReset()
    .mockImplementation((file) => {
      const { name } = file as File;
      return Promise.resolve({ image: bytesOf(name), thumbnail: bytesOf(`small ${name}`) });
    });
  vi.mocked(readPdf)
    .mockReset()
    .mockImplementation((file) => Promise.resolve(new Uint8Array((file as File).name.length)));
});

describe('The files of the page of a wish', () => {
  it('adds images and PDF files when the page is saved, and not before', async () => {
    const { server, kayak } = serverWithKayak();
    const page = await openWishPage(server);
    expect(page.getAllByText(said(/Tout le groupe les verra : n’ajoutez ni pièce d’identité/))).toHaveLength(2);

    await chooseImages(page, 'plage.jpg', 'port.jpg');
    await choosePdfs(page, 'prix.pdf');
    await waitFor(() => {
      expect(page.getAllByText('Sera ajouté à l’enregistrement.')).toHaveLength(3);
    });
    expect(kayak).toMatchObject({ images: [], attachments: [] });
    await savePage(page);

    expect(kayak.images).toMatchObject([{ image: bytesOf('plage.jpg') }, { image: bytesOf('port.jpg') }]);
    expect(kayak.attachments).toMatchObject([{ name: 'prix.pdf', byteCount: 8 }]);
    expect(await page.findByRole('button', { name: said('Voir en grand : Image 2 sur 2') })).toBeTruthy();
    expect(page.queryByText('Sera ajouté à l’enregistrement.')).toBeNull();
  });

  it('says at once why a file cannot be added, and saves the others', async () => {
    const { server, kayak } = serverWithKayak();
    vi.mocked(prepareImage).mockRejectedValueOnce(new ImageRefusedError('heic'));
    vi.mocked(readPdf).mockRejectedValueOnce(new PdfRefusedError('not-a-pdf'));
    const page = await openWishPage(server);
    await chooseImages(page, 'a.heic', 'b.jpg');
    await choosePdfs(page, 'c.pdf');

    expect(await item(page, 'a.heic').findByText(said(/format HEIC/))).toBeTruthy();
    expect(await item(page, 'c.pdf').findByText(said(/n’est pas un PDF/))).toBeTruthy();
    await press(page, 'Enregistrer');
    expect(await page.findByText(/^Le reste est enregistré/)).toBeTruthy();

    expect(kayak.images).toMatchObject([{ image: bytesOf('b.jpg') }]);
    expect(kayak.attachments).toEqual([]);
    await press(item(page, 'a.heic'), 'Ne pas ajouter');
    expect(page.queryByRole('listitem', { name: 'a.heic' })).toBeNull();
  });

  it('stays when a file turns out to be refused once the user leaves and saves', async () => {
    const { server, kayak } = serverWithKayak();
    let refuse: () => void = () => undefined;
    vi.mocked(prepareImage).mockReturnValueOnce(
      new Promise((_, reject) => {
        refuse = () => {
          reject(new ImageRefusedError('heic'));
        };
      }),
    );
    const page = await openWishPage(server);
    await chooseImages(page, 'a.heic', 'b.jpg');
    await press(page, 'Retour au tableau');
    await press(within(await screen.findByRole('alertdialog')), 'Enregistrer');

    refuse();

    expect(await page.findByText(/^Le reste est enregistré/)).toBeTruthy();
    expect(item(page, 'a.heic').getByText(said(/format HEIC/))).toBeTruthy();
    expect(kayak.images).toHaveLength(1);
  });

  it('stops a saving that lasts, keeps what is left and saves it later', async () => {
    const { server, kayak } = serverWithKayak();
    const page = await openWishPage(server);
    await userEvent.type(page.getByRole('textbox', { name: /^Envie/ }), ' de mer');
    await choosePdfs(page, 'prix.pdf');
    vi.mocked(server.clients.wishAttachments.addWishAttachment).mockImplementationOnce(
      (_, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new ConnectError('Stopped.', Code.Canceled));
          });
        }),
    );
    await press(page, 'Enregistrer');
    await waitFor(() => {
      expect(server.clients.wishAttachments.addWishAttachment).toHaveBeenCalledOnce();
    });

    // Leaving waits for the end, and the saving can still be stopped: the user is never stuck.
    await press(page, 'Retour au tableau');
    await press(page, 'Arrêter l’enregistrement');

    expect(await page.findByText(/^Enregistrement arrêté/)).toBeTruthy();
    expect(kayak).toMatchObject({ text: 'Kayak de mer', attachments: [] });
    await savePage(page);
    expect(kayak.attachments).toHaveLength(1);
  });

  it('keeps the file the server refuses, with the reason, and sends no more once the wish is full', async () => {
    const { server, kayak } = serverWithKayak({ attachments: ['1', '2', '3', '4'].map((id) => attachmentOf(id)) });
    const page = await openWishPage(server);
    await choosePdfs(page, 'a.pdf', 'b.pdf', 'c.pdf');

    await press(page, 'Enregistrer');

    expect(await item(page, 'b.pdf').findByText(said(/a déjà cinq pièces jointes/))).toBeTruthy();
    expect(item(page, 'c.pdf').getByText(said(/a déjà cinq pièces jointes/))).toBeTruthy();
    expect(server.clients.wishAttachments.addWishAttachment).toHaveBeenCalledTimes(2);

    // Making room for one is enough, without choosing it again.
    await press(item(page, '1.pdf'), 'Retirer le fichier');
    await press(item(page, 'c.pdf'), 'Ne pas ajouter');
    await savePage(page);
    expect(kayak.attachments.map(({ name }) => name)).toEqual(['2.pdf', '3.pdf', '4.pdf', 'a.pdf', 'b.pdf']);
  });

  it('sends a file again when the server did not answer, and adds it once when only the answer was lost', async () => {
    const { server, kayak } = serverWithKayak();
    const page = await openWishPage(server);
    await chooseImages(page, 'plage.jpg');
    server.nextFailure = new ConnectError('No server.', Code.Unavailable);
    await press(page, 'Enregistrer');
    expect(await page.findByText(said(/ne répond pas/))).toBeTruthy();
    expect(page.getByRole('listitem', { name: 'plage.jpg' })).toBeTruthy();

    server.loseNextAnswer = true;
    await savePage(page);

    expect(kayak.images).toHaveLength(1);
    await waitFor(() => {
      expect(page.queryByRole('listitem', { name: 'plage.jpg' })).toBeNull();
    });
    expect(prepareImage).toHaveBeenCalledOnce();
  });

  it('says that a file chosen can no longer be read', async () => {
    const { server } = serverWithKayak();
    const page = await openWishPage(server);
    await choosePdfs(page, 'prix.pdf');
    await item(page, 'prix.pdf').findByText('Sera ajouté à l’enregistrement.');
    vi.mocked(readPdf).mockRejectedValue(new Error('Gone.'));

    await press(page, 'Enregistrer');

    expect(await item(page, 'prix.pdf').findByText(/ne peut plus être lu/)).toBeTruthy();
  });

  it('adds a pasted image, and leaves a text pasted in a field alone', async () => {
    const { server } = serverWithKayak();
    const page = await openWishPage(server);
    fireEvent.paste(page.getByRole('textbox', { name: /^Envie/ }), {
      clipboardData: { files: [fileNamed('word.png')], types: ['text/plain', 'Files'] },
    });
    fireEvent.paste(document.body, {
      clipboardData: { files: [fileNamed('image.png'), fileNamed('port.jpg')], types: ['Files'] },
    });

    expect(page.getByRole('listitem', { name: 'Image collée' })).toBeTruthy();
    expect(page.getByRole('listitem', { name: 'port.jpg' })).toBeTruthy();
    expect(page.queryByRole('listitem', { name: 'word.png' })).toBeNull();
  });

  it('describes an image and renames a file, says why it is refused, and removes others', async () => {
    const { server, kayak } = serverWithKayak({ images: three(), attachments: two() });
    const page = await openWishPage(server);
    const caption = item(page, 'Image 2 sur 3').getByRole('textbox', { name: 'Légende' });
    await userEvent.click(caption);
    await userEvent.paste('a'.repeat(101));
    const name = item(page, 'prix.pdf').getByRole('textbox', { name: /^Nom/ });
    await userEvent.clear(name);
    await press(item(page, 'Le port'), 'Retirer l’image');

    await press(page, 'Enregistrer');

    expect(await page.findByText(said(/dépasse 100 caractères/))).toBeTruthy();
    expect(page.getByText(said(/nom de la pièce jointe est obligatoire/))).toBeTruthy();
    expect(kayak.images.map(({ id }) => id)).toEqual(['i1', 'i2']);

    await userEvent.clear(caption);
    await userEvent.type(caption, 'marée basse');
    await userEvent.type(name, 'Grille des prix');
    await savePage(page);
    expect(kayak.images[1]?.caption).toBe('marée basse');
    expect(kayak.attachments[0]?.name).toBe('Grille des prix');
  });

  it('keeps an item the user no longer wants to remove', async () => {
    const { server } = serverWithKayak({ images: three() });
    const page = await openWishPage(server);
    await press(item(page, 'La plage'), 'Retirer l’image');
    await press(item(page, 'La plage'), 'Garder');
    await press(page, 'Retour au tableau');
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('gives back the caption being typed of an image removed by mistake', async () => {
    const { server } = serverWithKayak({ images: three() });
    const page = await openWishPage(server);
    await userEvent.type(item(page, 'La plage').getByRole('textbox', { name: 'Légende' }), ' le soir');
    await press(item(page, 'La plage'), 'Retirer l’image');
    await press(item(page, 'La plage'), 'Garder');
    expect(item(page, 'La plage').getByRole<HTMLInputElement>('textbox', { name: 'Légende' }).value).toBe(
      'La plage le soir',
    );
  });

  it('shows an image large, and the others with the buttons and the arrow keys', async () => {
    const { server } = serverWithKayak({ images: [...three().slice(0, 2), imageOf('i3', { author: FORMER_MEMBER })] });
    const page = await openWishPage(server);
    await press(page, 'Voir en grand : La plage');
    const viewer = within(await screen.findByRole('dialog'));
    const image = await viewer.findByRole<HTMLImageElement>('img', { name: 'La plage' });
    expect(image.src).toBe(`data:image/webp;base64,${btoa('image i1')}`);
    expect(viewer.getByText(said(/^Vous, le 29 décembre 2026/))).toBeTruthy();
    expect(viewer.getByRole('button', { name: 'Précédente' }).getAttribute('aria-disabled')).toBe('true');

    await press(viewer, 'Suivante');
    expect(await viewer.findByRole('img', { name: said('Image 2 sur 3') })).toBeTruthy();
    await userEvent.keyboard('{ArrowRight}');
    expect(await viewer.findByText(said(/^Ancien membre, le/))).toBeTruthy();
    await userEvent.keyboard('{ArrowLeft}');
    expect(await viewer.findByRole('img', { name: said('Image 2 sur 3') })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says when an image cannot be loaded, and loads it again', async () => {
    const { server } = serverWithKayak({ images: three() });
    const page = await openWishPage(server);
    await waitFor(() => {
      expect(server.clients.wishImages.getWishImage).toHaveBeenCalledTimes(3);
    });
    server.nextFailure = new ConnectError('No server.', Code.Unavailable);
    await press(page, 'Voir en grand : La plage');
    const viewer = within(await screen.findByRole('dialog'));
    expect(await viewer.findByText(said(/ne répond pas/))).toBeTruthy();
    await press(viewer, /Réessayer/);
    expect(await viewer.findByRole('img', { name: 'La plage' })).toBeTruthy();
  });

  it('warns when little room is left in the trip, and says when there is none', async () => {
    const { server } = serverWithKayak();
    const MEGABYTE = 1024n * 1024n;
    server.fileVolume = create(TripFileVolumeSchema, {
      usedBytes: 432n * MEGABYTE + 5n,
      maximumBytes: 500n * MEGABYTE,
      isNearlyFull: true,
    });
    const page = await openWishPage(server);
    expect(page.getByText(said(/occupent 432 Mo sur 500 Mo/))).toBeTruthy();

    await chooseImages(page, 'plage.jpg');
    server.nextFailure = refusal(Code.FailedPrecondition, 'NO_ROOM_LEFT');
    await press(page, 'Enregistrer');
    expect(await item(page, 'plage.jpg').findByText(said(/plus de place pour les fichiers/))).toBeTruthy();
  });

  it('saves a file on the computer at once, one at a time, and says so', async () => {
    const { server } = serverWithKayak({ attachments: two() });
    let end: (saving: AttachmentSaving) => void = () => undefined;
    server.saveAttachment.mockReturnValueOnce(
      new Promise((resolve) => {
        end = resolve;
      }),
    );
    const page = await openWishPage(server);
    await press(item(page, 'prix.pdf'), 'Enregistrer sur mon ordinateur');
    expect(await page.findByText(said('Enregistrement de « prix.pdf » en cours'))).toBeTruthy();
    await press(item(page, 'horaires.pdf'), 'Enregistrer sur mon ordinateur');
    end('saved');

    expect(await page.findByText(said(/« prix.pdf » est enregistré sur votre ordinateur/))).toBeTruthy();
    expect(server.saveAttachment).toHaveBeenCalledExactlyOnceWith('w-kayak', 'prix');
  });

  it.each([
    ['busy', /« prix.pdf » n’a pas été enregistré.*autre fichier est déjà en cours/],
    ['unreachable', /ne répond pas/],
    ['not-written', /n’a pas pu l’écrire à cet endroit/],
    ['failed', /« prix.pdf » n’a pas été enregistré/],
  ] as const)('says why a file was not saved on the computer (%s)', async (saving, message) => {
    const { server } = serverWithKayak({ attachments: two() });
    server.saveAttachment.mockResolvedValue(saving);
    const page = await openWishPage(server);
    await press(item(page, 'prix.pdf'), 'Enregistrer sur mon ordinateur');
    expect(await page.findByText(said(message))).toBeTruthy();
  });
});
