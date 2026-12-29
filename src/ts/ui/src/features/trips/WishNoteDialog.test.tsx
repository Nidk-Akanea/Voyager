// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, ConnectError, FormattedBlockKind, FormattedTextSchema, WishKind } from '@voyager/grpc-client';

import { fakeTripsServer, type FakeTripsServer } from './testing/fakeTripsServer';
import { noteOf, storedWish, type StoredWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

vi.mock('../maps/MapCanvas', async () => ({
  MapCanvas: (await import('../maps/testing/FakeMapCanvas')).FakeMapCanvas,
}));
vi.mock('../../components/formattedText/FormattedTextEditor', async () => ({
  FormattedTextEditor: (await import('../../components/formattedText/testing/FakeFormattedTextEditor'))
    .FakeFormattedTextEditor,
}));

const TRIP_ID = 't1';

/** A trip with one wish, « Kayak ». */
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

type Scope = Awaited<ReturnType<typeof card>>;

async function press(where: Scope, name: string) {
  await userEvent.click(where.getByRole('button', { name }));
}

const note = (dialog: Scope) => dialog.findByRole<HTMLTextAreaElement>('textbox', { name: 'Note' });

async function openNote(server: FakeTripsServer, button: string) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await press(await card(), button);
  return within(await screen.findByRole('dialog', { name: said('Note de « Kayak »') }));
}

/** Opens the editor on « Mine », typed in place of nothing or of the note there was. */
async function writeMine(server: FakeTripsServer, button = 'Écrire une note') {
  const dialog = await openNote(server, button);
  if (button !== 'Écrire une note') {
    await press(dialog, 'Modifier');
  }
  const field = await note(dialog);
  await userEvent.clear(field);
  await userEvent.type(field, 'Mine');
  return dialog;
}

const isClosed = () =>
  waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });

describe('WishNoteDialog', () => {
  it('writes the first note at once, and shows its start on the card', async () => {
    const { server, kayak } = serverWithKayak();

    const dialog = await writeMine(server);
    expect(dialog.getByText(/Tout le groupe la verra/)).toBeTruthy();
    await press(dialog, 'Enregistrer');

    await isClosed();
    expect(kayak.note).toEqual(noteOf('Mine'));
    expect((await card()).getByText('Mine')).toBeTruthy();
    expect((await card()).getByRole('button', { name: 'Lire la note' })).toBeTruthy();
  });

  it('shows the note with its formatting before it is changed', async () => {
    const { server, kayak } = serverWithKayak({
      note: create(FormattedTextSchema, {
        blocks: [
          { kind: FormattedBlockKind.PARAGRAPH, runs: [{ text: 'Prix : ' }, { text: '15 €', bold: true }] },
          { kind: FormattedBlockKind.BULLET_ITEM, runs: [{ text: 'En juillet' }] },
        ],
      }),
      noteVersion: 3,
    });

    const dialog = await openNote(server, 'Lire la note');
    expect(dialog.getByText('15 €').tagName).toBe('STRONG');
    expect(dialog.getByRole('listitem').textContent).toBe('En juillet');
    expect(dialog.queryByRole('textbox')).toBeNull();

    await press(dialog, 'Modifier');
    await userEvent.clear(await note(dialog));
    await press(dialog, 'Enregistrer');

    await isClosed();
    expect(kayak.note).toBeUndefined();
    expect((await card()).getByRole('button', { name: 'Écrire une note' })).toBeTruthy();
  });

  it('shows what another member wrote meanwhile, keeps mine, and saves it only if I ask', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await writeMine(server);
    Object.assign(kayak, { note: noteOf('Theirs'), noteVersion: 1 });

    await press(dialog, 'Enregistrer');

    const theirs = within(await dialog.findByRole('group', { name: 'La note de l’autre membre' }));
    expect(theirs.getByText('Theirs')).toBeTruthy();
    expect((await note(dialog)).value).toBe('Mine');
    // It would erase what they wrote without asking.
    await press(dialog, 'Enregistrer');
    expect(kayak.note).toEqual(noteOf('Theirs'));

    await press(dialog, 'Enregistrer la mienne à la place');
    await isClosed();
    expect(kayak.note).toEqual(noteOf('Mine'));
  });

  it('says why mine is refused in place of theirs', async () => {
    const { server, kayak } = serverWithKayak({ note: noteOf('a'.repeat(5000)), noteVersion: 1 });
    const dialog = await openNote(server, 'Lire la note');
    await press(dialog, 'Modifier');
    await userEvent.type(await note(dialog), 'b');
    Object.assign(kayak, { note: noteOf('Theirs'), noteVersion: 2 });
    // Too long, whatever the other member wrote: the board is read again, and shows theirs.
    await press(dialog, 'Enregistrer');
    await press(
      within(await dialog.findByRole('group', { name: 'La note de l’autre membre' })),
      'Enregistrer la mienne à la place',
    );

    expect(await dialog.findByText(said('La note dépasse 5 000 caractères.'))).toBeTruthy();
    expect(kayak.note).toEqual(noteOf('Theirs'));
  });

  it('keeps theirs when I give up mine', async () => {
    const { server, kayak } = serverWithKayak({ note: noteOf('Old'), noteVersion: 1 });
    const dialog = await writeMine(server, 'Lire la note');
    Object.assign(kayak, { note: undefined, noteVersion: 2 });
    await press(dialog, 'Enregistrer');

    expect(await dialog.findByText(/a effacé la note/)).toBeTruthy();
    await press(dialog, 'Abandonner la mienne');

    await isClosed();
    expect(kayak.note).toBeUndefined();
  });

  it('keeps what is typed when the server does not answer', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await writeMine(server);
    server.nextFailure = new ConnectError('Unavailable.', Code.Unavailable);

    await press(dialog, 'Enregistrer');

    expect(await dialog.findByText(/serveur/)).toBeTruthy();
    expect((await note(dialog)).value).toBe('Mine');
    expect(kayak.note).toBeUndefined();
  });

  it('says why a note is refused', async () => {
    const { server } = serverWithKayak({ note: noteOf('a'.repeat(5000)), noteVersion: 1 });
    const dialog = await openNote(server, 'Lire la note');
    await press(dialog, 'Modifier');
    await userEvent.type(await note(dialog), 'b');
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(said('La note dépasse 5 000 caractères.'))).toBeTruthy();
  });

  it('asks before leaving with something typed', async () => {
    const { server } = serverWithKayak();
    const dialog = await writeMine(server);

    await press(dialog, 'Fermer');
    await press(within(dialog.getByRole('group')), 'Continuer à écrire');
    expect((await note(dialog)).value).toBe('Mine');

    await userEvent.clear(await note(dialog));
    await press(dialog, 'Fermer');
    await isClosed();
  });
});
