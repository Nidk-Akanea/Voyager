// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, ListWishesResponseSchema, WishKind } from '@voyager/grpc-client';

import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { storedWish, type StoredWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { TripDetails } from './TripDetails';
import { TripWishes } from './TripWishes';

const TRIP_ID = 't1';

function serverWithWishes(...wishes: StoredWish[]): FakeTripsServer {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  server.wishes.push(...wishes);
  return server;
}

const wish = (id: string, text: string, values: Partial<StoredWish> = {}) => storedWish(id, TRIP_ID, text, values);
const gulf = () => wish('w-gulf', 'Golfe du Morbihan', { kind: WishKind.DESTINATION });
const kayak = (values: Partial<StoredWish> = {}) => wish('w-kayak', 'Kayak', { kind: WishKind.ACTIVITY, ...values });
const nature = () => wish('w-nature', 'Plutôt nature', { kind: WishKind.THEME });

function row(name: string): HTMLElement {
  return screen.getByRole('listitem', { name });
}

function changeButton(name: string): HTMLElement | undefined {
  return within(row(name)).getAllByRole('button', { name: 'Modifier' })[0];
}

/** The buttons of the wish itself come before those of the wishes attached to it. */
async function press(name: string, button: string) {
  const found = within(await screen.findByRole('listitem', { name })).getAllByRole('button', { name: button })[0];
  if (found === undefined) {
    throw new Error(`${name} has no button ${button}.`);
  }
  await userEvent.click(found);
}

async function choose(name: string, item: RegExp | string) {
  await press(name, 'Plus');
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

/** The wishes shown, in order, whatever list they are in. */
function shown(): (string | null)[] {
  return screen.queryAllByRole('listitem').map((item) => item.getAttribute('aria-label'));
}

describe('TripWishes', () => {
  it('says when the trip has no wish yet, then shows the one noted, to classify, with its author', async () => {
    const server = serverWithWishes();
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    expect(await screen.findByText('Aucune envie pour l’instant.')).toBeTruthy();

    const text = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });
    await userEvent.type(text, 'Golfe du Morbihan{Enter}');

    const noted = await screen.findByRole('listitem', { name: 'Golfe du Morbihan' });
    expect(within(noted).getByText('À classer')).toBeTruthy();
    expect(within(noted).getByText(/Notée par vous/)).toBeTruthy();
    // Ready for the next one.
    await expect.poll(() => text.value).toBe('');
    expect(document.activeElement).toBe(text);
  });

  it('gives each new wish its own identifier', async () => {
    const server = serverWithWishes();
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    const text = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });

    for (const name of ['Kayak', 'Voile']) {
      await userEvent.type(text, `${name}{Enter}`);
      await screen.findByRole('listitem', { name });
      await expect.poll(() => text.value).toBe('');
    }

    expect(new Set(server.wishes.map((noted) => noted.id)).size).toBe(2);
  });

  it('names the author of a wish, and says when they are a former member', async () => {
    const server = serverWithWishes(
      wish('w1', 'Voile', { notedByMe: false, authorName: 'Member B' }),
      wish('w2', 'Phare', { notedByMe: false, authorName: '' }),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    expect(within(await screen.findByRole('listitem', { name: 'Voile' })).getByText(/Member B/)).toBeTruthy();
    expect(within(row('Phare')).getByText(/ancien membre.*20 décembre 2026/)).toBeTruthy();
  });

  it('gives a wish a type and a note', async () => {
    const server = serverWithWishes(wish('w1', 'Golfe du Morbihan'));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await press('Golfe du Morbihan', 'Modifier');
    const form = await screen.findByRole('form');
    expect(document.activeElement).toBe(within(form).getByRole('textbox', { name: /Envie/ }));
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Type' }), 'Destination');
    await userEvent.type(within(form).getByRole('textbox', { name: 'Note' }), 'Plutôt en juillet');
    await userEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));

    await expect.poll(() => screen.queryByRole('form')).toBeNull();
    expect(within(row('Golfe du Morbihan')).getByText('Destination')).toBeTruthy();
    expect(within(row('Golfe du Morbihan')).getByText('Plutôt en juillet')).toBeTruthy();
    // Back where the member was in the list.
    expect(document.activeElement).toBe(changeButton('Golfe du Morbihan'));
  });

  it('says why a wish is refused, and keeps what was typed', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Noter l’envie' }));
    expect(await screen.findByText('Le texte de l’envie est obligatoire.')).toBeTruthy();

    await press('Kayak', 'Modifier');
    const form = await screen.findByRole('form');
    const text = within(form).getByRole<HTMLInputElement>('textbox', { name: /Envie/ });
    await userEvent.clear(text);
    await userEvent.click(text);
    await userEvent.paste('x'.repeat(201));
    await userEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));

    expect(await within(form).findByText('Le texte de l’envie dépasse 200 caractères.')).toBeTruthy();
    expect(text.value).toHaveLength(201);
    expect(server.wishes.map((stored) => stored.text)).toEqual(['Kayak']);
  });

  it('moves a wish one place at a time, or straight to an end', async () => {
    renderTrips(serverWithWishes(kayak(), nature(), gulf()), <TripWishes tripId={TRIP_ID} />);

    await choose('Golfe du Morbihan', 'Placer en premier');
    await expect.poll(shown).toEqual(['Golfe du Morbihan', 'Kayak', 'Plutôt nature']);

    await press('Kayak', 'Descendre');
    await expect.poll(shown).toEqual(['Golfe du Morbihan', 'Plutôt nature', 'Kayak']);

    await press('Kayak', 'Monter');
    await expect.poll(shown).toEqual(['Golfe du Morbihan', 'Kayak', 'Plutôt nature']);

    await choose('Golfe du Morbihan', 'Placer en dernier');
    await expect.poll(shown).toEqual(['Kayak', 'Plutôt nature', 'Golfe du Morbihan']);
  });

  it('does not offer to move the first wish up, nor the last one down', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await press('Kayak', 'Monter');
    await press('Plutôt nature', 'Descendre');

    expect(server.clients.wishes.moveWish).not.toHaveBeenCalled();
  });

  it('shows the wishes attached to a destination under it, moves them there, and detaches them', async () => {
    const server = serverWithWishes(kayak(), nature(), gulf());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', /Rattacher à .*Golfe du Morbihan/);
    expect(await within(row('Golfe du Morbihan')).findByRole('listitem', { name: 'Kayak' })).toBeTruthy();
    await choose('Plutôt nature', /Rattacher à .*Golfe du Morbihan/);
    await expect.poll(shown).toEqual(['Golfe du Morbihan', 'Kayak', 'Plutôt nature']);

    await press('Plutôt nature', 'Monter');
    await expect.poll(shown).toEqual(['Golfe du Morbihan', 'Plutôt nature', 'Kayak']);

    await choose('Plutôt nature', 'Détacher de sa destination');
    await expect.poll(shown).toEqual(['Golfe du Morbihan', 'Kayak', 'Plutôt nature']);
    expect(within(row('Golfe du Morbihan')).queryByRole('listitem', { name: 'Plutôt nature' })).toBeNull();
    // Its row is drawn anew in the other list: the member keeps their place.
    await expect.poll(() => document.activeElement).toBe(changeButton('Plutôt nature'));
  });

  it('shows in the main list a wish whose destination is not there', async () => {
    const server = serverWithWishes(kayak(), nature());
    const list = server.clients.wishes.listWishes;
    vi.mocked(list).mockImplementation(() =>
      Promise.resolve(
        create(ListWishesResponseSchema, {
          wishes: [{ wishId: 'w-lost', tripId: TRIP_ID, text: 'Kayak', destinationId: 'w-unknown' }],
        }),
      ),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    expect(await screen.findByRole('listitem', { name: 'Kayak' })).toBeTruthy();
  });

  it('offers to attach only a theme or an activity', async () => {
    renderTrips(serverWithWishes(gulf(), wish('w1', 'Voile')), <TripWishes tripId={TRIP_ID} />);

    await press('Voile', 'Plus');

    expect(await screen.findByRole('menuitem', { name: 'Supprimer' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Rattacher/ })).toBeNull();
  });

  it('warns before a new type detaches wishes', async () => {
    renderTrips(serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf' })), <TripWishes tripId={TRIP_ID} />);

    await press('Golfe du Morbihan', 'Modifier');
    const form = await screen.findByRole('form');
    expect(within(form).queryByText(/n’étant plus une destination/)).toBeNull();
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Type' }), 'Thème');
    expect(within(form).getByText(/n’étant plus une destination/)).toBeTruthy();
    expect(within(form).getByText('Kayak')).toBeTruthy();
    await userEvent.click(within(form).getByRole('button', { name: 'Annuler' }));

    await press('Kayak', 'Modifier');
    const kayakForm = await screen.findByRole('form');
    await userEvent.selectOptions(within(kayakForm).getByRole('combobox', { name: 'Type' }), 'Destination');
    expect(within(kayakForm).getByText(/cette envie sera détachée/)).toBeTruthy();

    // Detached, or attached, while its form is open: the warning says what is true now.
    await choose('Kayak', 'Détacher de sa destination');
    await expect.poll(() => within(kayakForm).queryByText(/cette envie sera détachée/)).toBeNull();
    await choose('Kayak', /Rattacher à/);
    expect(await within(kayakForm).findByText(/cette envie sera détachée/)).toBeTruthy();
  });

  it('keeps what is typed in the form, whatever is asked on the other wishes', async () => {
    renderTrips(serverWithWishes(gulf(), kayak()), <TripWishes tripId={TRIP_ID} />);

    await press('Golfe du Morbihan', 'Modifier');
    const note = within(await screen.findByRole('form')).getByRole<HTMLTextAreaElement>('textbox', { name: 'Note' });
    await userEvent.type(note, 'Plutôt en juillet');

    await choose('Kayak', 'Supprimer');
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Annuler', hidden: true }),
    );
    await expect.poll(() => screen.queryByRole('alertdialog')).toBeNull();
    expect(note.isConnected).toBe(true);

    // The open form takes the focus instead of giving way to another.
    await press('Kayak', 'Modifier');
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /^Envie/ }));
    expect(note.value).toBe('Plutôt en juillet');
  });

  it('deletes a destination after a warning that names what it detaches', async () => {
    const server = serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf' }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Golfe du Morbihan', 'Supprimer');
    let dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/C’est définitif/)).toBeTruthy();
    expect(within(dialog).getByText('Kayak')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(server.wishes).toHaveLength(2);

    await choose('Golfe du Morbihan', 'Supprimer');
    dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await expect.poll(() => server.wishes.map((stored) => stored.text)).toEqual(['Kayak']);
    await expect.poll(shown).toEqual(['Kayak']);
    await expect.poll(() => document.activeElement).toBe(changeButton('Kayak'));
  });

  it('says that a wish deleted by another member meanwhile no longer exists', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await press('Kayak', 'Modifier');
    const form = await screen.findByRole('form');
    server.wishes.splice(0, 1);
    await userEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));

    expect(await within(form).findByText('Cette envie n’existe plus.')).toBeTruthy();
    expect(await screen.findByText('Aucune envie pour l’instant.')).toBeTruthy();
  });

  it('says that the destination was deleted meanwhile, and leaves the wish where it was', async () => {
    const server = serverWithWishes(kayak(), gulf());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await screen.findByRole('listitem', { name: 'Kayak' });
    server.wishes.splice(1, 1);
    await choose('Kayak', /Rattacher à/);

    expect(await screen.findByText(/Cette destination n’existe plus/)).toBeTruthy();
    await expect.poll(shown).toEqual(['Kayak']);
  });

  it('shows a wish whose answer was lost, without noting it twice', async () => {
    const server = serverWithWishes();
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nouvelle envie' }), 'Kayak');
    server.loseNextAnswer = true;
    await userEvent.click(screen.getByRole('button', { name: 'Noter l’envie' }));
    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(await screen.findByRole('listitem', { name: 'Kayak' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Noter l’envie' }));

    await expect.poll(() => screen.queryByText(/Le serveur ne répond pas/)).toBeNull();
    expect(server.wishes).toHaveLength(1);
  });

  it('says that the server does not answer, and changes nothing', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await screen.findByRole('listitem', { name: 'Kayak' });
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await press('Kayak', 'Descendre');

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(shown()).toEqual(['Kayak', 'Plutôt nature']);

    // Everything works again, and the failure goes away with the next success, whatever it is.
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    expect(await screen.findByRole('listitem', { name: 'Voile' })).toBeTruthy();
    await expect.poll(() => screen.queryByText(/Le serveur ne répond pas/)).toBeNull();
  });

  it('says that the server does not answer when a wish is changed or deleted', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await press('Kayak', 'Modifier');
    const form = await screen.findByRole('form');
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(form).findByText(/Le serveur ne répond pas/)).toBeTruthy();
    await userEvent.click(within(form).getByRole('button', { name: 'Annuler' }));

    await choose('Kayak', 'Supprimer');
    const dialog = await screen.findByRole('alertdialog');
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    expect(await within(dialog).findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(server.wishes).toHaveLength(1);
  });

  it('notes a new wish when the text changed after a lost answer', async () => {
    const server = serverWithWishes();
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    const text = await screen.findByRole('textbox', { name: 'Nouvelle envie' });

    await userEvent.type(text, 'Kayak');
    server.loseNextAnswer = true;
    await userEvent.type(text, '{Enter}');
    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    await userEvent.type(text, ' de mer{Enter}');
    expect(await screen.findByText(/a bien été enregistré/)).toBeTruthy();
    await userEvent.type(text, '{Enter}');

    await expect.poll(shown).toEqual(['Kayak', 'Kayak de mer']);
  });
});

describe('TripDetails with wishes', () => {
  it('says that the trip no longer exists when it was deleted while a wish was noted', async () => {
    const server = serverWithWishes();
    renderTrips(server, <TripDetails tripId={TRIP_ID} onClose={() => undefined} />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nouvelle envie' }), 'Kayak');
    server.trips.splice(0, 1);
    await userEvent.click(screen.getByRole('button', { name: 'Noter l’envie' }));

    expect(await screen.findByText('Ce voyage n’existe plus.')).toBeTruthy();
    await expect.poll(() => screen.queryByRole('textbox', { name: 'Nouvelle envie' })).toBeNull();
  });

  it('says that the trip no longer exists when it was deleted while a wish was moved', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <TripDetails tripId={TRIP_ID} onClose={() => undefined} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    server.trips.splice(0);
    server.wishes.splice(0);
    await press('Kayak', 'Descendre');

    expect(await screen.findByText('Ce voyage n’existe plus.')).toBeTruthy();
    await expect.poll(() => screen.queryByRole('textbox', { name: 'Nouvelle envie' })).toBeNull();
  });

  it('says that deleting the trip deletes its wishes', async () => {
    const server = serverWithWishes(kayak(), nature(), gulf());
    renderTrips(server, <TripDetails tripId={TRIP_ID} onClose={() => undefined} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce voyage' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/le voyage et ses envies disparaîtront/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await expect.poll(() => server.wishes).toEqual([]);
  });
});
