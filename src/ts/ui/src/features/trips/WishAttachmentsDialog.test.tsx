// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';

import { Code, ConnectError, TripFileVolumeSchema, WishStatus, type AttachmentSaving } from '@voyager/grpc-client';

import type * as ReadPdfModule from './readPdf';
import { PdfRefusedError, readPdf } from './readPdf';
import { attachmentOf, type StoredAttachment } from './testing/fakeAttachments';
import { FORMER_MEMBER } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { storedWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

// The files of jsdom cannot be read: readPdf.test.ts tests it apart.
vi.mock('./readPdf', async (importOriginal) => ({
  ...(await importOriginal<typeof ReadPdfModule>()),
  readPdf: vi.fn(),
}));

const TRIP_ID = 't1';

/** A trip with one wish, the kayak, not classed yet. */
function serverWithKayak(attachments: StoredAttachment[] = [], status = WishStatus.NEW) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak = storedWish('w-kayak', TRIP_ID, 'Kayak', { attachments, status });
  server.wishes.push(kayak);
  return { server, kayak };
}

async function card() {
  return within(await screen.findByRole('listitem', { name: 'Kayak' }));
}

/** Shows the wishes, and opens the attached files of the kayak. */
async function openAttachments(server: FakeTripsServer) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await userEvent.click((await card()).getByRole('button', { name: said(/^(Joindre un PDF|Pièces jointes)/) }));
  return within(await screen.findByRole('dialog', { name: said('Pièces jointes de « Kayak »') }));
}

type Dialog = Awaited<ReturnType<typeof openAttachments>>;

async function choose(dialog: Dialog, ...names: readonly string[]) {
  const files = names.map((name) => new File([name], name, { type: 'application/pdf' }));
  await userEvent.upload(dialog.getByLabelText(/Joindre des fichiers PDF/), files, { applyAccept: false });
}

async function press(where: Pick<Dialog, 'getByRole'>, name: string | RegExp) {
  await userEvent.click(where.getByRole('button', { name: said(name) }));
}

function item(dialog: Dialog, name: string) {
  return within(dialog.getByRole('listitem', { name }));
}

const two = () => [attachmentOf('prix'), attachmentOf('horaires', { byteCount: 12_000, author: FORMER_MEMBER })];

beforeEach(() => {
  vi.mocked(readPdf).mockReset();
  vi.mocked(readPdf).mockImplementation((file) => Promise.resolve(new Uint8Array((file as File).name.length)));
});

describe('WishAttachmentsDialog', () => {
  it.each([WishStatus.NEW, WishStatus.TO_WORK_ON, WishStatus.SELECTED, WishStatus.REJECTED])(
    'adds files in the order they were chosen, which the card counts, whatever the status of the wish (%i)',
    async (status) => {
      const { server, kayak } = serverWithKayak([], status);
      const dialog = await openAttachments(server);
      expect(dialog.getByText(said(/n’ajoutez ni pièce d’identité.*peut contenir le nom de son auteur/))).toBeTruthy();

      await choose(dialog, 'prix.pdf', 'horaires.pdf');

      await waitFor(() => {
        expect(kayak.attachments).toMatchObject([{ name: 'prix.pdf' }, { name: 'horaires.pdf', byteCount: 12 }]);
      });
      const files = within(await dialog.findByRole('list', { name: 'Pièces jointes' }));
      expect(await files.findByRole('listitem', { name: 'horaires.pdf' })).toBeTruthy();
      await waitFor(() => {
        expect(dialog.getAllByRole('listitem')).toHaveLength(2);
      });
      await press(dialog, 'Fermer');
      expect((await card()).getByText(said('Pièces jointes (2)'))).toBeTruthy();
    },
  );

  it('says what each file weighs, who added it and when', async () => {
    const { server } = serverWithKayak(two());

    const dialog = await openAttachments(server);

    expect(item(dialog, 'prix.pdf').getByText(said('PDF, 2,4 Mo'))).toBeTruthy();
    expect(item(dialog, 'prix.pdf').getByText(said(/^Vous, le 30 décembre 2026/))).toBeTruthy();
    expect(item(dialog, 'horaires.pdf').getByText(said('PDF, 12 Ko'))).toBeTruthy();
    expect(item(dialog, 'horaires.pdf').getByText(said(/^Ancien membre, le/))).toBeTruthy();
  });

  it.each([
    ['too-heavy', /dépasse 10 Mo/],
    ['not-a-pdf', /n’est pas un PDF, quel que soit son nom/],
  ] as const)('refuses a file without sending it, and says why (%s)', async (reason, message) => {
    const { server, kayak } = serverWithKayak();
    vi.mocked(readPdf).mockRejectedValue(new PdfRefusedError(reason));
    const dialog = await openAttachments(server);

    await choose(dialog, 'programme.pdf');

    expect(await dialog.findByText(said(message))).toBeTruthy();
    expect(item(dialog, 'programme.pdf').queryByRole('button', { name: 'Réessayer' })).toBeNull();
    expect(server.clients.wishAttachments.addWishAttachment).not.toHaveBeenCalled();
    expect(kayak.attachments).toEqual([]);
  });

  it.each([
    ['ATTACHMENT_NOT_A_PDF', Code.InvalidArgument, /n’est pas un PDF/],
    ['ATTACHMENT_TOO_LARGE', Code.InvalidArgument, /dépasse 10 Mo/],
    ['TOO_MANY_ATTACHMENTS', Code.FailedPrecondition, /a déjà cinq pièces jointes/],
    ['NO_ROOM_LEFT', Code.FailedPrecondition, /plus de place pour les fichiers de ce voyage/],
    ['WISH_NOT_FOUND', Code.NotFound, /Cette envie n’existe plus/],
  ])('explains the refusal %s', async (reason, code, message) => {
    const { server } = serverWithKayak();
    const dialog = await openAttachments(server);
    server.nextFailure = refusal(code, reason);

    await choose(dialog, 'prix.pdf');

    expect(await dialog.findByText(said(message))).toBeTruthy();
  });

  it('sends the file again when the server did not answer, without choosing it again', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openAttachments(server);
    server.nextFailure = new ConnectError('No server.', Code.Unavailable);
    await choose(dialog, 'prix.pdf');
    expect(await dialog.findByText(said(/ne répond pas/))).toBeTruthy();

    await press(item(dialog, 'prix.pdf'), 'Réessayer');

    await waitFor(() => {
      expect(kayak.attachments).toMatchObject([{ name: 'prix.pdf' }]);
    });
  });

  it('stops sending once the wish is full, and says so for each file left', async () => {
    const { server, kayak } = serverWithKayak(['a', 'b', 'c', 'd'].map((id) => attachmentOf(id)));
    const dialog = await openAttachments(server);

    await choose(dialog, '5.pdf', '6.pdf', '7.pdf', '8.pdf');

    expect(await dialog.findAllByText(said(/a déjà cinq pièces jointes/))).toHaveLength(3);
    expect(server.clients.wishAttachments.addWishAttachment).toHaveBeenCalledTimes(2);

    // Another member makes room.
    kayak.attachments = kayak.attachments.slice(1);
    await press(item(dialog, '8.pdf'), 'Réessayer');
    await waitFor(() => {
      expect(kayak.attachments.map(({ name }) => name)).toEqual(['b.pdf', 'c.pdf', 'd.pdf', '5.pdf', '8.pdf']);
    });
  });

  it('asks before closing while a file is being sent, and gives it up', async () => {
    const { server } = serverWithKayak();
    let signal: AbortSignal | undefined;
    vi.mocked(server.clients.wishAttachments.addWishAttachment).mockImplementationOnce((_, options) => {
      signal = options?.signal;
      return new Promise(() => undefined);
    });
    const dialog = await openAttachments(server);
    await choose(dialog, 'prix.pdf');
    await item(dialog, 'prix.pdf').findByText('Envoi en cours');

    await press(dialog, 'Fermer');
    expect(dialog.getByText(said(/Des fichiers sont en cours d’ajout/))).toBeTruthy();
    await press(dialog, 'Fermer et abandonner');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(signal?.aborted).toBe(true);
  });

  it('saves a file on the computer, one at a time, and says so', async () => {
    const { server } = serverWithKayak(two());
    let end: (saving: AttachmentSaving) => void = () => undefined;
    server.saveAttachment.mockReturnValueOnce(
      new Promise((resolve) => {
        end = resolve;
      }),
    );
    const dialog = await openAttachments(server);

    await press(item(dialog, 'prix.pdf'), 'Enregistrer sur mon ordinateur');
    expect(await dialog.findByText(said('Enregistrement de « prix.pdf » en cours'))).toBeTruthy();
    await press(item(dialog, 'horaires.pdf'), 'Enregistrer sur mon ordinateur');
    end('saved');

    expect(await dialog.findByText(said(/« prix.pdf » est enregistré sur votre ordinateur/))).toBeTruthy();
    expect(server.saveAttachment).toHaveBeenCalledExactlyOnceWith('w-kayak', 'prix');
  });

  it.each([
    ['busy', /« prix.pdf » n’a pas été enregistré.*autre fichier est déjà en cours/],
    ['unreachable', /ne répond pas/],
    ['not-written', /n’a pas pu l’écrire à cet endroit/],
    ['failed', /« prix.pdf » n’a pas été enregistré/],
  ] as const)('says why a file was not saved (%s)', async (saving, message) => {
    const { server } = serverWithKayak(two());
    server.saveAttachment.mockResolvedValue(saving);
    const dialog = await openAttachments(server);

    await press(item(dialog, 'prix.pdf'), 'Enregistrer sur mon ordinateur');

    expect(await dialog.findByText(said(message))).toBeTruthy();
  });

  it('says that the app could not save the file at all', async () => {
    const { server } = serverWithKayak(two());
    server.saveAttachment.mockRejectedValue(new Error('Refused.'));
    const dialog = await openAttachments(server);

    await press(item(dialog, 'prix.pdf'), 'Enregistrer sur mon ordinateur');

    expect(await dialog.findByText(said(/« prix.pdf » n’a pas été enregistré/))).toBeTruthy();
  });

  it('says nothing when the user chose no place', async () => {
    const { server } = serverWithKayak(two());
    server.saveAttachment.mockResolvedValue('cancelled');
    const dialog = await openAttachments(server);

    await press(item(dialog, 'prix.pdf'), 'Enregistrer sur mon ordinateur');

    await waitFor(() => {
      expect(dialog.queryByText(said(/Enregistrement de/))).toBeNull();
    });
    expect(dialog.queryByText(said(/enregistré/))).toBeNull();
  });

  it('takes away a file another member removed, when the user saves it', async () => {
    const { server, kayak } = serverWithKayak(two());
    server.saveAttachment.mockResolvedValue('gone');
    const dialog = await openAttachments(server);
    kayak.attachments = kayak.attachments.slice(1);

    await press(item(dialog, 'prix.pdf'), 'Enregistrer sur mon ordinateur');

    expect(await dialog.findByText(said(/Ce fichier n’existe plus/))).toBeTruthy();
    await waitFor(() => {
      expect(dialog.queryByRole('listitem', { name: 'prix.pdf' })).toBeNull();
    });
  });

  it('renames a file, and says why a name is refused', async () => {
    const { server, kayak } = serverWithKayak(two());
    const dialog = await openAttachments(server);
    await press(item(dialog, 'prix.pdf'), 'Renommer');
    const field = dialog.getByRole('textbox', { name: /Nom/ });
    expect(document.activeElement).toBe(field);

    await userEvent.clear(field);
    await userEvent.type(field, '{Enter}');
    expect(await dialog.findByText(said(/nom de la pièce jointe est obligatoire/))).toBeTruthy();
    await userEvent.type(field, `${'a'.repeat(101)}{Enter}`);
    expect(await dialog.findByText(said(/dépasse 100 caractères/))).toBeTruthy();
    await userEvent.clear(field);
    await userEvent.type(field, 'Grille des prix{Enter}');

    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: 'Grille des prix' }));
    });
    expect(kayak.attachments[0]?.name).toBe('Grille des prix');
    expect(dialog.queryByRole('textbox')).toBeNull();
  });

  it('asks before closing with a name that was not sent', async () => {
    const { server } = serverWithKayak(two());
    const dialog = await openAttachments(server);
    await press(item(dialog, 'prix.pdf'), 'Renommer');
    await userEvent.type(dialog.getByRole('textbox', { name: /Nom/ }), ' 2027{Escape}');

    expect(dialog.getByText(said(/Un texte n’a pas été envoyé/))).toBeTruthy();
    await press(dialog, 'Continuer à écrire');

    expect(dialog.getByRole<HTMLInputElement>('textbox', { name: /Nom/ }).value).toBe('prix.pdf 2027');
  });

  it('keeps what is typed when another member removed the file, and says so', async () => {
    const { server, kayak } = serverWithKayak(two());
    const dialog = await openAttachments(server);
    await press(item(dialog, 'prix.pdf'), 'Renommer');
    kayak.attachments = kayak.attachments.slice(1);

    await userEvent.type(dialog.getByRole('textbox', { name: /Nom/ }), ' 2027{Enter}');

    expect(await dialog.findByText(said(/Ce fichier n’existe plus/))).toBeTruthy();
    expect(dialog.getByRole<HTMLInputElement>('textbox', { name: /Nom/ }).value).toBe('prix.pdf 2027');
    await press(dialog, 'Annuler');
    expect(dialog.queryByRole('listitem', { name: 'prix.pdf' })).toBeNull();
  });

  it('removes a file once confirmed', async () => {
    const { server, kayak } = serverWithKayak(two());
    const dialog = await openAttachments(server);
    await press(item(dialog, 'prix.pdf'), 'Retirer le fichier');
    expect(dialog.getByText(said(/Vous ne pourrez pas le récupérer/))).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(kayak.attachments).toHaveLength(2);

    await press(item(dialog, 'prix.pdf'), 'Retirer le fichier');
    await press(item(dialog, 'prix.pdf'), 'Retirer');

    await waitFor(() => {
      expect(dialog.queryByRole('listitem', { name: 'prix.pdf' })).toBeNull();
    });
    expect(kayak.attachments.map(({ id }) => id)).toEqual(['horaires']);
    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: 'horaires.pdf' }));
    });
  });

  it('warns when little room is left in the trip', async () => {
    const { server } = serverWithKayak();
    const MEGABYTE = 1024n * 1024n;
    server.fileVolume = create(TripFileVolumeSchema, {
      usedBytes: 432n * MEGABYTE,
      maximumBytes: 500n * MEGABYTE,
      isNearlyFull: true,
    });

    const dialog = await openAttachments(server);

    expect(dialog.getByText(said(/les pièces jointes de ce voyage occupent 432 Mo sur 500 Mo/))).toBeTruthy();
  });

  it('says that deleting the wish deletes its attached files too', async () => {
    const { server } = serverWithKayak(two());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await press(await card(), 'Plus');
    await userEvent.click(await screen.findByRole('menuitem', { name: /Supprimer/ }));

    expect(await screen.findByText(said(/Ses pièces jointes seront supprimées aussi/))).toBeTruthy();
  });
});
