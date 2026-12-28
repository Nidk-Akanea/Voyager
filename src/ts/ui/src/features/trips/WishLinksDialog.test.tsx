// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, WishStatus } from '@voyager/grpc-client';

import { linkOf, type StoredLink } from './testing/fakeLinks';
import { FORMER_MEMBER } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { storedWish, type StoredWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

const TRIP_ID = 't1';
const ADDRESS = 'https://example.org/kayak';

/** A trip with one wish, the kayak, not classed yet. */
function serverWithKayak(links: StoredLink[] = [], status = WishStatus.NEW) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak: StoredWish = storedWish('w-kayak', TRIP_ID, 'Kayak', { links, status });
  server.wishes.push(kayak);
  return { server, kayak };
}

const hours = (values: Partial<StoredLink> = {}) => linkOf('l1', ADDRESS, { name: 'Horaires et prix', ...values });

async function card() {
  return within(await screen.findByRole('listitem', { name: 'Kayak' }));
}

/** Shows the wishes, and opens the links of the kayak. */
async function openLinks(server: FakeTripsServer) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await userEvent.click((await card()).getByRole('button', { name: said(/^(Ajouter un lien|Liens)/) }));
  return within(await screen.findByRole('dialog', { name: said('Liens de « Kayak »') }));
}

type Dialog = Awaited<ReturnType<typeof openLinks>>;

function item(dialog: Dialog, name = 'Horaires et prix') {
  return within(dialog.getByRole('listitem', { name }));
}

function newLink(dialog: Dialog) {
  return within(dialog.getByRole('form', { name: 'Nouveau lien' }));
}

function field(where: Pick<Dialog, 'getByRole'>, name: RegExp) {
  return where.getByRole<HTMLInputElement>('textbox', { name });
}

async function press(where: Pick<Dialog, 'getByRole'>, name: string) {
  await userEvent.click(where.getByRole('button', { name }));
}

describe('WishLinksDialog', () => {
  it.each([WishStatus.NEW, WishStatus.TO_WORK_ON, WishStatus.SELECTED, WishStatus.REJECTED])(
    'adds a link, which the card counts, whatever the status of the wish (%i)',
    async (status) => {
      const { server, kayak } = serverWithKayak([], status);
      const dialog = await openLinks(server);
      expect(dialog.getByText(said(/Tout le groupe les verra/))).toBeTruthy();

      await userEvent.type(field(newLink(dialog), /Adresse/), ADDRESS);
      await userEvent.type(field(newLink(dialog), /Nom/), 'Horaires et prix{Enter}');

      const link = await dialog.findByRole('link', { name: 'Horaires et prix' });
      expect(link.getAttribute('href')).toBe(ADDRESS);
      expect(kayak.links).toMatchObject([{ address: ADDRESS, name: 'Horaires et prix' }]);
      expect(field(newLink(dialog), /Adresse/).value).toBe('');
      expect(field(newLink(dialog), /Nom/).value).toBe('');
      expect(screen.getByText(said('Liens (1)'))).toBeTruthy();
    },
  );

  it('shows the site, who added it and when, and opens it outside the app', async () => {
    const { server } = serverWithKayak([hours({ author: 'Member B' })]);
    const dialog = await openLinks(server);

    expect(item(dialog).getByText(said('Site : example.org'))).toBeTruthy();
    expect(item(dialog).getByText(said(/^Member B, le 28 décembre 2026 à \d\d:\d\d$/))).toBeTruthy();
    const link = item(dialog).getByRole('link');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });

  it('shows the address of a link without name, and names a former member', async () => {
    const { server } = serverWithKayak([hours({ name: '', author: FORMER_MEMBER })]);
    const dialog = await openLinks(server);

    expect(item(dialog, ADDRESS).getByRole('link', { name: ADDRESS })).toBeTruthy();
    expect(item(dialog, ADDRESS).getByText(said(/^Ancien membre, le/))).toBeTruthy();
  });

  it('says why an address is refused, and keeps what is typed', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openLinks(server);

    await userEvent.type(field(newLink(dialog), /Adresse/), 'exemple{Enter}');

    expect(await dialog.findByText(said(/Ce n’est pas l’adresse complète d’une page web/))).toBeTruthy();
    expect(field(newLink(dialog), /Adresse/).value).toBe('exemple');
    expect(kayak.links).toEqual([]);
  });

  it.each([
    ['ADDRESS_HAS_CREDENTIALS', Code.InvalidArgument, /un nom d’utilisateur ou un mot de passe/],
    ['ADDRESS_TOO_LONG', Code.InvalidArgument, /dépasse 2 000 caractères/],
    ['LINK_NAME_TOO_LONG', Code.InvalidArgument, /dépasse 100 caractères/],
  ])('explains the refusal %s', async (reason, code, message) => {
    const { server } = serverWithKayak();
    const dialog = await openLinks(server);
    await userEvent.type(field(newLink(dialog), /Adresse/), ADDRESS);
    server.nextFailure = refusal(code, reason);

    await press(dialog, 'Ajouter le lien');

    expect(await dialog.findByText(said(message))).toBeTruthy();
  });

  it('refuses an eleventh link', async () => {
    const { server, kayak } = serverWithKayak(
      Array.from({ length: 10 }, (_, index) => linkOf(`l${String(index)}`, `https://example.org/${String(index)}`)),
    );
    const dialog = await openLinks(server);

    await userEvent.type(field(newLink(dialog), /Adresse/), `${ADDRESS}{Enter}`);

    expect(await dialog.findByText(said(/a déjà dix liens/))).toBeTruthy();
    expect(kayak.links).toHaveLength(10);
  });

  it('sends the same link again when the answer was lost', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openLinks(server);
    await userEvent.type(field(newLink(dialog), /Adresse/), ADDRESS);
    vi.mocked(server.clients.wishLinks.addWishLink).mockRejectedValueOnce(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );

    await press(dialog, 'Ajouter le lien');
    expect(await dialog.findByText(/ne répond pas/)).toBeTruthy();
    expect(field(newLink(dialog), /Adresse/).value).toBe(ADDRESS);
    await press(dialog, 'Ajouter le lien');

    await waitFor(() => {
      expect(kayak.links).toHaveLength(1);
    });
    const [first, second] = vi.mocked(server.clients.wishLinks.addWishLink).mock.calls;
    expect(second?.[0].linkId).toBe(first?.[0].linkId);
  });

  it('corrects a link of another member', async () => {
    const { server, kayak } = serverWithKayak([hours({ author: 'Member B' })]);
    const dialog = await openLinks(server);

    await press(item(dialog), 'Corriger le lien');
    const address = field(item(dialog), /Adresse/);
    expect(document.activeElement).toBe(address);
    expect(address.value).toBe(ADDRESS);
    await userEvent.clear(field(item(dialog), /Nom/));
    await userEvent.type(field(item(dialog), /Nom/), 'Prix{Enter}');

    expect(await dialog.findByRole('link', { name: 'Prix' })).toBeTruthy();
    expect(kayak.links).toMatchObject([{ address: ADDRESS, name: 'Prix', author: 'Member B' }]);
    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: 'Prix' }));
    });
  });

  it('keeps the correction being typed when another member removes the link', async () => {
    const { server, kayak } = serverWithKayak([hours()]);
    const dialog = await openLinks(server);
    await press(item(dialog), 'Corriger le lien');
    await userEvent.type(field(item(dialog), /Nom/), ' 2026');
    kayak.links = [];

    await press(item(dialog), 'Enregistrer');

    expect(await item(dialog).findByText(said(/Ce lien n’existe plus/))).toBeTruthy();
    expect(field(item(dialog), /Nom/).value).toBe('Horaires et prix 2026');
    await press(item(dialog), 'Annuler');
    expect(dialog.queryByRole('listitem')).toBeNull();
  });

  it('removes a link after asking, and keeps the focus in the dialog', async () => {
    const { server, kayak } = serverWithKayak([hours()]);
    const dialog = await openLinks(server);

    await press(item(dialog), 'Retirer le lien');
    await userEvent.keyboard('{Escape}');
    expect(kayak.links).toHaveLength(1);
    expect(item(dialog).queryByText(said(/Retirer ce lien/))).toBeNull();

    await press(item(dialog), 'Retirer le lien');
    await press(item(dialog), 'Retirer');

    await waitFor(() => {
      expect(dialog.queryByRole('listitem')).toBeNull();
    });
    expect(kayak.links).toEqual([]);
    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('button', { name: 'Fermer' }));
    });
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((await card()).getByRole('button', { name: 'Ajouter un lien' })).toBeTruthy();
  });

  it('asks before losing what is typed', async () => {
    const { server } = serverWithKayak();
    const dialog = await openLinks(server);
    await userEvent.type(field(newLink(dialog), /Adresse/), ADDRESS);

    await press(dialog, 'Fermer');
    expect(dialog.getByText(said(/Il sera perdu/))).toBeTruthy();
    await press(dialog, 'Continuer à écrire');
    expect(field(newLink(dialog), /Adresse/).value).toBe(ADDRESS);
    await press(dialog, 'Fermer');
    await press(dialog, 'Fermer sans envoyer');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('DeleteWishDialog', () => {
  it('says that the links go with the wish', async () => {
    const { server } = serverWithKayak([hours()]);
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await userEvent.click((await card()).getByRole('button', { name: 'Plus' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Supprimer' }));

    expect(await screen.findByText(said('Ses liens seront supprimés aussi.'))).toBeTruthy();
  });
});
