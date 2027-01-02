// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, ConnectError, WishKind, WishStatus } from '@voyager/grpc-client';

import { linkOf } from './testing/fakeLinks';
import { refusal } from './testing/fakeTripsServer';
import { noteOf, storedWish } from './testing/fakeWishes';
import { openWishPage, press, readBoardAgain, savePage, serverWithKayak, type Scope } from './testing/openWishPage';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripDetails } from './TripDetails';

vi.mock('../maps/MapCanvas', async () => ({
  MapCanvas: (await import('../maps/testing/FakeMapCanvas')).FakeMapCanvas,
}));
vi.mock('../../components/formattedText/FormattedTextEditor', async () => ({
  FormattedTextEditor: (await import('../../components/formattedText/testing/FakeFormattedTextEditor'))
    .FakeFormattedTextEditor,
}));

const POSITION = { latitude: 47.5, longitude: -2.75 };

const text = (page: Scope) => page.getByRole<HTMLInputElement>('textbox', { name: /^Envie/, hidden: true });
const note = (page: Scope) => page.findByRole<HTMLTextAreaElement>('textbox', { name: 'Note', hidden: true });
const coordinates = (page: Scope) => page.getByRole<HTMLInputElement>('textbox', { name: 'Coordonnées' });
const kind = (page: Scope) => page.getByRole<HTMLSelectElement>('combobox', { name: 'Type' });
const isPageClosed = () => screen.queryByRole('article', { hidden: true }) === null;

async function retype(field: HTMLElement, value: string) {
  await userEvent.clear(field);
  await userEvent.type(field, value);
}

describe('WishPage', () => {
  it('saves everything that was changed at once, and nothing before', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY, status: WishStatus.REJECTED });
    const page = await openWishPage(server, { isRejected: true });

    await retype(text(page), 'Kayak de mer');
    await userEvent.type(await note(page), 'Le matin');
    await userEvent.type(coordinates(page), '47.5, -2.75');
    await press(page, 'Ajouter un lien');
    await userEvent.type(page.getByRole('textbox', { name: /^Adresse/ }), 'https://example.org/kayak');
    expect(page.getByText(/ne sont pas enregistrées/)).toBeTruthy();
    expect(kayak).toMatchObject({ text: 'Kayak', links: [] });
    expect(kayak.note).toBeUndefined();
    expect(kayak.position).toBeUndefined();

    await savePage(page);

    expect(kayak).toMatchObject({ text: 'Kayak de mer', note: noteOf('Le matin'), position: POSITION });
    expect(kayak.links).toMatchObject([{ address: 'https://example.org/kayak' }]);
    expect(page.getByRole('heading', { name: 'Kayak de mer' })).toBeTruthy();
    expect(page.getByRole('link', { name: 'https://example.org/kayak' })).toBeTruthy();
    await press(page, 'Retour au tableau');
    expect(isPageClosed()).toBe(true);
  });

  it('abandons everything with « Annuler »', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY, note: noteOf('Le matin'), noteVersion: 1 });
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    await userEvent.type(await note(page), ' et le soir');
    await press(page, 'Ajouter un lien');

    await press(page, 'Annuler');

    expect(text(page).value).toBe('Kayak');
    expect((await note(page)).value).toBe('Le matin');
    expect(page.queryByRole('textbox', { name: /^Adresse/ })).toBeNull();
    await press(page, 'Retour au tableau');
    expect(isPageClosed()).toBe(true);
    expect(kayak.text).toBe('Kayak');
    expect(server.clients.wishes.updateWish).not.toHaveBeenCalled();
  });

  it('keeps what another member changed elsewhere in the same wish', async () => {
    const { server, kayak } = serverWithKayak({
      kind: WishKind.ACTIVITY,
      links: [linkOf('l1', 'https://example.org/')],
    });
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    Object.assign(kayak, { kind: WishKind.LODGING, note: noteOf('Theirs'), noteVersion: 1 });
    kayak.links.push(linkOf('l2', 'https://example.org/2'));

    await savePage(page);

    expect(kayak).toMatchObject({ text: 'Kayak de mer', kind: WishKind.LODGING, note: noteOf('Theirs') });
    expect(kayak.links).toHaveLength(2);
    expect((await note(page)).value).toBe('Theirs');
  });

  it('shows what another member wrote of the same thing, and asks which one to keep', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
    const page = await openWishPage(server);
    await userEvent.type(await note(page), 'Mine');
    await userEvent.type(text(page), ' de mer');
    Object.assign(kayak, { text: 'Canoë', note: noteOf('Theirs'), noteVersion: 1 });

    await press(page, 'Enregistrer');

    await waitFor(() => {
      expect(page.getAllByRole('group', { name: 'Changé par un autre membre' })).toHaveLength(2);
    });
    const conflict = (theirs: string) => {
      const groups = page.getAllByRole('group', { name: 'Changé par un autre membre' });
      const group = groups.find((candidate) => within(candidate).queryByText(theirs) !== null);
      expect(group).toBeDefined();
      return within(group ?? document.body);
    };
    conflict('Canoë');
    conflict('Theirs');
    expect(kayak).toMatchObject({ text: 'Canoë', note: noteOf('Theirs') });
    // Not without an answer.
    await press(page, 'Enregistrer');
    expect(await page.findByText(/Une partie n’est pas enregistrée/)).toBeTruthy();
    expect(kayak).toMatchObject({ text: 'Canoë', note: noteOf('Theirs') });

    await press(conflict('Canoë'), 'Prendre le sien');
    await press(conflict('Theirs'), 'Garder le mien');
    expect(text(page).value).toBe('Canoë');
    expect((await note(page)).value).toBe('Mine');
    await savePage(page);
    expect(kayak).toMatchObject({ text: 'Canoë', note: noteOf('Mine') });
  });

  it('says so as soon as the board shows it, before saving', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY, position: POSITION });
    const page = await openWishPage(server);
    await retype(coordinates(page), '1, 2');
    kayak.position = undefined;

    readBoardAgain();

    expect(await page.findByText(/l’a retiré entre-temps/)).toBeTruthy();
    await press(page, 'Garder le mien');
    await savePage(page);
    expect(kayak.position).toEqual({ latitude: 1, longitude: 2 });
  });

  it('saves the rest when a part is refused, and keeps that part with the reason', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    await userEvent.type(coordinates(page), 'Vannes');

    await press(page, 'Enregistrer');

    expect(await page.findByText(/Ce ne sont pas des coordonnées/)).toBeTruthy();
    expect(page.getByText(/Une partie n’est pas enregistrée/)).toBeTruthy();
    expect(kayak.text).toBe('Kayak de mer');
    expect(coordinates(page).value).toBe('Vannes');

    await retype(coordinates(page), '47.5, -2.75');
    expect(page.queryByText(/Ce ne sont pas des coordonnées/)).toBeNull();
    await savePage(page);
    expect(kayak.position).toEqual(POSITION);
  });

  it('loses nothing when the server does not answer, and saves again', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    await userEvent.type(await note(page), 'Le matin');
    server.nextFailure = new ConnectError('No server.', Code.Unavailable);

    await press(page, 'Enregistrer');

    expect(await page.findByText(said(/ne répond pas/))).toBeTruthy();
    expect(text(page).value).toBe('Kayak de mer');
    expect((await note(page)).value).toBe('Le matin');
    expect(kayak.note).toBeUndefined();
    await savePage(page);
    expect(kayak).toMatchObject({ text: 'Kayak de mer', note: noteOf('Le matin') });
  });

  it('says that it is saved when only the answer was lost', async () => {
    const { server, kayak } = serverWithKayak();
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    server.loseNextAnswer = true;
    await savePage(page);
    expect(kayak.text).toBe('Kayak de mer');
  });

  it('lets what was written be copied once another member deleted the wish', async () => {
    const { server } = serverWithKayak();
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    server.wishes.splice(0);

    await press(page, 'Enregistrer');

    expect(await page.findByText(/Copiez ce que vous voulez garder/)).toBeTruthy();
    expect(text(page).value).toBe('Kayak de mer');
    expect(page.getByRole('button', { name: 'Enregistrer' }).getAttribute('aria-disabled')).toBe('true');
    await press(page, 'Retour au tableau');
    const question = within(await screen.findByRole('alertdialog'));
    expect(question.queryByRole('button', { name: 'Enregistrer' })).toBeNull();
    await press(question, 'Abandonner');
    expect(isPageClosed()).toBe(true);
  });

  it('lets it be copied too once another member deleted the trip', async () => {
    const { server } = serverWithKayak();
    const onClose = vi.fn();
    renderTrips(server, <TripDetails isShown tripId="t1" onClose={onClose} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kayak' }));
    await userEvent.type(text(screen), ' de mer');
    server.trips.splice(0);
    server.wishes.splice(0);

    readBoardAgain();

    expect(await screen.findByText(/Copiez ce que vous voulez garder/)).toBeTruthy();
    expect(text(screen).value).toBe('Kayak de mer');
    expect(screen.queryByRole('button', { name: 'Réglages' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    await press(within(await screen.findByRole('alertdialog')), 'Abandonner');
    expect(onClose).toHaveBeenCalledOnce();
  });

  describe('when the user leaves with something unsaved', () => {
    async function leave() {
      const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
      const page = await openWishPage(server);
      await userEvent.type(text(page), ' de mer');
      await press(page, 'Retour au tableau');
      return { server, kayak, page, question: within(await screen.findByRole('alertdialog')) };
    }

    it('stays', async () => {
      const { page, question } = await leave();
      await press(question, 'Rester ici');
      expect(text(page).value).toBe('Kayak de mer');
    });

    it('abandons', async () => {
      const { kayak, question } = await leave();
      await press(question, 'Abandonner');
      expect(isPageClosed()).toBe(true);
      expect(kayak.text).toBe('Kayak');
    });

    it('saves, then leaves', async () => {
      const { kayak, question } = await leave();
      await press(question, 'Enregistrer');
      await waitFor(() => {
        expect(isPageClosed()).toBe(true);
      });
      expect(kayak.text).toBe('Kayak de mer');
      expect(screen.getByRole('listitem', { name: 'Kayak de mer', hidden: true })).toBeTruthy();
    });

    it('stays when what it saves is refused', async () => {
      const { server, page, question } = await leave();
      server.nextFailure = refusal(Code.InvalidArgument, 'TEXT_TOO_LONG');
      await press(question, 'Enregistrer');
      expect(await page.findByText(/dépasse 200 caractères/)).toBeTruthy();
      expect(isPageClosed()).toBe(false);
    });
  });

  it('asks the same before the window closes, and before going back to the trips', async () => {
    const { server } = serverWithKayak();
    const onClose = vi.fn();
    renderTrips(server, <TripDetails isShown tripId="t1" onClose={onClose} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kayak' }));
    expect(server.windowClosing.setUnsavedChanges).toHaveBeenLastCalledWith(false);
    await userEvent.type(screen.getByRole('textbox', { name: /^Envie/ }), ' de mer');
    expect(server.windowClosing.setUnsavedChanges).toHaveBeenLastCalledWith(true);

    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    await press(within(await screen.findByRole('alertdialog')), 'Rester ici');
    expect(onClose).not.toHaveBeenCalled();

    server.windowClosing.request();
    await press(within(await screen.findByRole('alertdialog', { hidden: true })), 'Abandonner');
    expect(server.windowClosing.close).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('warns, before saving, of what a new type removes, and brings it back with the type', async () => {
    const attached = storedWish('w-food', 't1', 'Crêperie', { kind: WishKind.ACTIVITY, destinationId: 'w-kayak' });
    const { server, kayak } = serverWithKayak({ kind: WishKind.DESTINATION, position: POSITION }, attached);
    const page = await openWishPage(server);
    expect([...kind(page).options].map((option) => option.textContent)).toEqual([
      'À classer',
      'Lieu',
      'Activité',
      'Moment',
      'Hébergement',
      'Transport',
      'Thème',
    ]);

    await userEvent.selectOptions(kind(page), 'Moment');
    expect(page.getByText(/la sienne sera retirée/)).toBeTruthy();
    expect(page.getByText(/n’étant plus un lieu/)).toBeTruthy();
    expect(page.getByText('Crêperie')).toBeTruthy();
    expect(page.queryByRole('textbox', { name: 'Coordonnées' })).toBeNull();
    await userEvent.selectOptions(page.getByRole('combobox', { name: 'Saison ou mois' }), 'juillet');
    await userEvent.type(page.getByRole('textbox', { name: 'Année' }), '2027');
    await userEvent.selectOptions(page.getByRole('combobox', { name: 'Durée' }), 'un week-end');

    await savePage(page);

    expect(kayak).toMatchObject({ kind: WishKind.TIME, position: undefined });
    expect(kayak.period).toMatchObject({ year: 2027, part: { case: 'month', value: 7 } });
    expect(kayak.duration).toBeDefined();
    expect(attached.destinationId).toBe('');
  });

  it('says so when another member changed the type, and what was typed has no place left', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
    const page = await openWishPage(server);
    await userEvent.type(coordinates(page), '1, 2');
    kayak.kind = WishKind.THEME;
    await press(page, 'Enregistrer');
    expect(await page.findByText(/elle n’y a plus sa place/)).toBeTruthy();
  });

  it('keeps what was typed to copy, and asks before leaving, when the board already shows the new type', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    await userEvent.type(coordinates(page), '1, 2');
    kayak.kind = WishKind.THEME;
    readBoardAgain();
    expect(await page.findByText(/a changé le type de l’envie/)).toBeTruthy();
    expect(page.getByText('1, 2')).toBeTruthy();

    await press(page, 'Enregistrer');

    expect(await page.findByText(/elle n’y a plus sa place/)).toBeTruthy();
    expect(kayak).toMatchObject({ text: 'Kayak de mer', position: undefined });
    await press(page, 'Retour au tableau');
    await press(within(await screen.findByRole('alertdialog')), 'Rester ici');
    await press(page, 'Oublier');
    await press(page, 'Retour au tableau');
    expect(isPageClosed()).toBe(true);
  });

  it('stops a saving the server does not answer, and gives the page back at once', async () => {
    const { server, kayak } = serverWithKayak();
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');
    vi.mocked(server.clients.wishes.updateWish).mockImplementationOnce(
      (_, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new ConnectError('Stopped.', Code.Canceled));
          });
        }),
    );
    await press(page, 'Enregistrer');

    await press(page, 'Arrêter l’enregistrement');

    expect(await page.findByText(/^Enregistrement arrêté/)).toBeTruthy();
    expect(text(page).value).toBe('Kayak de mer');
    await savePage(page);
    expect(kayak.text).toBe('Kayak de mer');
  });

  it('gives the position clicked on the map, opened on the other wishes, and removes it', async () => {
    const village = storedWish('w-village', 't1', 'Village A', { kind: WishKind.DESTINATION, position: POSITION });
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY }, village);
    const page = await openWishPage(server);
    expect(server.maps.service.getMap).not.toHaveBeenCalled();
    await press(page, 'Choisir sur la carte');
    expect((await page.findByTestId('map')).dataset.start).toBe('47.5, -2.75');

    await press(page, 'Click on the map');
    expect(coordinates(page).value).toBe('47.5622, -2.8371');
    expect(page.getByTestId('marker').dataset.point).toBe('47.5622, -2.8371');
    await savePage(page);
    expect(kayak.position).toEqual({ latitude: 47.5622, longitude: -2.8371 });
    expect(page.getByRole('link', { name: 'Ouvrir dans Google Maps' })).toBeTruthy();

    await press(page, 'Retirer la position');
    expect(kayak.position).toBeDefined();
    await savePage(page);
    expect(kayak.position).toBeUndefined();
  });

  it('says why a year or a number of days is refused, and keeps what was typed', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.TIME });
    const page = await openWishPage(server);
    await userEvent.type(page.getByRole('textbox', { name: 'Année' }), 'bientôt');
    await userEvent.selectOptions(page.getByRole('combobox', { name: 'Durée' }), 'un nombre de jours');
    await userEvent.type(page.getByRole('textbox', { name: /Nombre de jours/ }), '10');

    await press(page, 'Enregistrer');

    expect(await page.findByText(/L’année est un nombre entier, de 2000 à 2100/)).toBeTruthy();
    expect(page.getByRole<HTMLInputElement>('textbox', { name: 'Année' }).value).toBe('bientôt');
    expect(kayak.duration).toMatchObject({ days: 10 });
    expect(kayak.period).toBeUndefined();
  });

  it('corrects and removes links, and keeps one that changed meanwhile for the user to choose', async () => {
    const { server, kayak } = serverWithKayak({
      links: [linkOf('l1', 'https://example.org/1', { name: 'Horaires' }), linkOf('l2', 'https://example.org/2')],
    });
    const page = await openWishPage(server);
    const hours = within(page.getByRole('listitem', { name: 'Horaires' }));
    expect(hours.getByText(said('Site : example.org'))).toBeTruthy();

    await press(hours, 'Corriger le lien');
    expect(document.activeElement).toBe(hours.getByRole('textbox', { name: /^Adresse/ }));
    await retype(hours.getByRole('textbox', { name: /^Nom/ }), 'Horaires et prix');
    await press(within(page.getByRole('listitem', { name: 'https://example.org/2' })), 'Retirer le lien');
    expect(page.getByText('Sera retiré à l’enregistrement.')).toBeTruthy();
    expect(kayak.links).toHaveLength(2);
    Object.assign(kayak.links[0] ?? {}, { name: 'Tarifs' });

    await press(page, 'Enregistrer');

    expect(await page.findByText(said('Tarifs (https://example.org/1)'))).toBeTruthy();
    expect(kayak.links).toMatchObject([{ id: 'l1', name: 'Tarifs' }]);
    await press(page, 'Garder le mien');
    await savePage(page);
    expect(kayak.links).toMatchObject([{ id: 'l1', name: 'Horaires et prix' }]);
  });

  it('asks before it removes a link another member corrected meanwhile', async () => {
    const { server, kayak } = serverWithKayak({ links: [linkOf('l1', 'https://example.org/1')] });
    const page = await openWishPage(server);
    await press(page, 'Retirer le lien');
    Object.assign(kayak.links[0] ?? {}, { address: 'https://example.org/2' });

    await press(page, 'Enregistrer');

    expect(await page.findByText(/a changé la même chose/)).toBeTruthy();
    expect(kayak.links).toHaveLength(1);
    await press(page, 'Retirer quand même');
    await savePage(page);
    expect(kayak.links).toEqual([]);
  });

  it('gives back what was typed of a link another member removed', async () => {
    const { server, kayak } = serverWithKayak({ links: [linkOf('l1', 'https://example.org/1')] });
    const page = await openWishPage(server);
    await press(page, 'Corriger le lien');
    await userEvent.type(page.getByRole('textbox', { name: /^Nom/ }), 'Horaires');
    kayak.links = [];

    await press(page, 'Enregistrer');

    expect(await page.findByText(said(/Vous aviez écrit : Horaires https:\/\/example.org\/1/))).toBeTruthy();
    await press(page, 'Oublier');
    expect(page.queryByText(said(/Vous aviez écrit/))).toBeNull();
  });

  it('gives an opinion and decides at once, without saving the page', async () => {
    const { server, kayak } = serverWithKayak({ kind: WishKind.ACTIVITY });
    const page = await openWishPage(server);
    await userEvent.type(text(page), ' de mer');

    await press(page, /Mettre dans .*À travailler/);
    await waitFor(() => {
      expect(kayak.status).toBe(WishStatus.TO_WORK_ON);
    });
    await press(page, 'Donner mon avis');
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.click(dialog.getByRole('radio', { name: 'J’adore' }));
    await press(dialog, 'Enregistrer');

    expect(await page.findByText(said('Score : 3'))).toBeTruthy();
    expect(kayak.text).toBe('Kayak');
    expect(text(page).value).toBe('Kayak de mer');
    await waitFor(() => {
      expect(document.activeElement).toBe(page.getByRole('region', { name: 'Ce qu’en dit le groupe', hidden: true }));
    });
  });
});
