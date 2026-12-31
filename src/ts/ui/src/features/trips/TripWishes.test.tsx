// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { createEvent, fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, GetWishBoardResponseSchema, WishKind, WishOpinionLevel, WishStatus } from '@voyager/grpc-client';

import { question } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { opinion, storedWish, type StoredWish } from './testing/fakeWishes';
import { openTripSettings } from './testing/openTripPanel';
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

function cardOf(name: string): HTMLElement {
  return screen.getByRole('listitem', { name });
}

function changeButton(name: string): HTMLElement {
  return within(cardOf(name)).getByRole('button', { name: 'Modifier' });
}

async function press(name: string, button: RegExp | string) {
  await userEvent.click(within(await screen.findByRole('listitem', { name })).getByRole('button', { name: button }));
}

async function choose(name: string, item: RegExp | string) {
  await press(name, 'Plus');
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

function column(name: string): HTMLElement {
  return screen.getByRole('region', { name });
}

/** The wishes shown in a column, in order. */
function shownIn(name: string): (string | null)[] {
  return [...column(name).querySelectorAll('li[aria-label]')].map((item) => item.getAttribute('aria-label'));
}

/** Every wish shown, column after column. */
function shown(): (string | null)[] {
  return ['Nouvelle', 'À travailler', 'Retenue', 'Refusée'].flatMap(shownIn);
}

/** Opens the opinion of the user on a wish, and chooses one. */
async function judge(name: string, level: string): Promise<HTMLElement> {
  await press(name, /avis$/);
  // Opened a second time, jsdom keeps the dialog hidden from screen readers; a browser does not.
  const dialog = await screen.findByRole('dialog', { hidden: true });
  await userEvent.click(within(dialog).getByRole('radio', { name: level, hidden: true }));
  return dialog;
}

async function save(dialog: HTMLElement) {
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer', hidden: true }));
}

/**
 * Drags a wish over a column, with the data the browser carries from one to the other. As a browser does, it drops the
 * wish there only when the column accepts it. Returns whether it did, and what is dragged.
 */
function drag(name: string, target: string): { readonly accepted: boolean; readonly types: readonly string[] } {
  // The text selected on the page, which the browser puts there first.
  const values = new Map([['text/plain', 'Traveler A']]);
  const dataTransfer = {
    get types() {
      return [...values.keys()];
    },
    clearData: () => {
      values.clear();
    },
    setData: (type: string, value: string) => values.set(type, value),
    getData: (type: string) => values.get(type) ?? '',
  };
  expect(cardOf(name).draggable).toBe(true);
  fireEvent.dragStart(cardOf(name), { dataTransfer });
  // False: the column prevented what the browser does by default, which is to refuse the drop.
  const accepted = !fireEvent.dragEnter(column(target), { dataTransfer });
  expect(fireEvent.dragOver(column(target), { dataTransfer })).toBe(!accepted);
  if (accepted) {
    fireEvent.drop(column(target), { dataTransfer });
  }
  fireEvent.dragEnd(cardOf(name), { dataTransfer });
  return { accepted, types: dataTransfer.types };
}

/** Leaves the next call without an answer, until the test makes it fail: the server does not answer. */
function holdNextAnswer(call: (...args: never[]) => Promise<unknown>): () => void {
  let fail: () => void = () => undefined;
  vi.mocked(call).mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        fail = () => {
          reject(refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'));
        };
      }),
  );
  return () => {
    fail();
  };
}

/** Leaves the time for a call that should not be sent to be sent. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 50));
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
    expect(within(noted).getByText(/^Score.*0.*aucun avis$/)).toBeTruthy();
    expect(shownIn('Nouvelle')).toEqual(['Golfe du Morbihan']);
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
    expect(within(cardOf('Phare')).getByText(/ancien membre.*20 décembre 2026/)).toBeTruthy();
  });

  it('gives a wish a type and corrects its text', async () => {
    const server = serverWithWishes(wish('w1', 'Golfe du Morbihan'));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await press('Golfe du Morbihan', 'Modifier');
    const form = await screen.findByRole('form');
    expect(document.activeElement).toBe(within(form).getByRole('textbox', { name: /Envie/ }));
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Type' }), 'Lieu');
    await userEvent.type(within(form).getByRole('textbox', { name: /Envie/ }), ', plutôt en juillet');
    await userEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));

    await expect.poll(() => screen.queryByRole('form')).toBeNull();
    expect(within(cardOf('Golfe du Morbihan, plutôt en juillet')).getByText('Lieu')).toBeTruthy();
    // Back where the member was on the board.
    expect(document.activeElement).toBe(changeButton('Golfe du Morbihan, plutôt en juillet'));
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

  it('has a column for each status, which says how many wishes it has and puts the best score first', async () => {
    renderTrips(
      serverWithWishes(
        wish('w-lighthouse', 'Phare', { opinions: [opinion(WishOpinionLevel.FINE_BY_ME)] }),
        wish('w-sailing', 'Voile', { opinions: [opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
        kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT), opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
        wish('w-nature', 'Plutôt nature', { status: WishStatus.REJECTED }),
      ),
      <TripWishes tripId={TRIP_ID} />,
    );
    await screen.findByRole('listitem', { name: 'Kayak' });

    expect(screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual([
      expect.stringMatching(/Nouvelle.*3/),
      expect.stringMatching(/À travailler.*0/),
      expect.stringMatching(/Retenue.*0/),
      expect.stringMatching(/Refusée.*1/),
      'Carte des envies',
    ]);
    expect(shownIn('Nouvelle')).toEqual(['Kayak', 'Phare', 'Voile']);
    expect(shownIn('Refusée')).toEqual(['Plutôt nature']);
  });

  it('moves a wish to another column by its menu, where it keeps its opinions', async () => {
    const server = serverWithWishes(kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT, 'Member B')] }), nature());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', /Mettre dans .*À travailler/);

    await expect.poll(() => shownIn('À travailler')).toEqual(['Kayak']);
    expect(within(cardOf('Kayak')).getByText('Member B')).toBeTruthy();
    // Its card is drawn anew in the other column: the member keeps their place.
    await expect.poll(() => document.activeElement).toBe(changeButton('Kayak'));
  });

  it('moves a wish to the column it is dropped on', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    // Nothing but the wish goes with it: another program would read the rest.
    expect(drag('Kayak', 'À travailler')).toEqual({ accepted: true, types: ['application/x-voyager-wish'] });
    await expect.poll(() => shownIn('À travailler')).toEqual(['Kayak']);
    await expect.poll(() => document.activeElement).toBe(changeButton('Kayak'));

    expect(drag('Kayak', 'À travailler').accepted).toBe(false);
    await settle();
    expect(server.clients.wishBoard.changeWishStatus).toHaveBeenCalledOnce();
  });

  it('offers only the columns a wish can go to, by its menu and by dragging it', async () => {
    renderTrips(
      serverWithWishes(kayak(), wish('w1', 'Voile', { status: WishStatus.TO_WORK_ON }), {
        ...nature(),
        status: WishStatus.SELECTED,
      }),
      <TripWishes tripId={TRIP_ID} />,
    );
    const offered = async (name: string) => {
      await press(name, 'Plus');
      const items = (await screen.findAllByRole('menuitem', { name: /Mettre dans/ })).map((item) => item.textContent);
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => screen.queryByRole('menuitem')).toBeNull();
      return items;
    };
    await screen.findByRole('listitem', { name: 'Kayak' });

    expect(await offered('Kayak')).toEqual([expect.stringContaining('À travailler')]);
    expect(await offered('Voile')).toEqual([expect.stringContaining('Retenue'), expect.stringContaining('Refusée')]);
    expect(await offered('Plutôt nature')).toEqual([expect.stringContaining('À travailler')]);

    expect(drag('Kayak', 'Retenue').accepted).toBe(false);
    expect(drag('Kayak', 'Refusée').accepted).toBe(false);
    expect(drag('Voile', 'Nouvelle').accepted).toBe(false);
    expect(drag('Plutôt nature', 'Refusée').accepted).toBe(false);
  });

  it('says that a wish can no longer go there when another member moved it meanwhile', async () => {
    const agreed = ['Member B', 'Member C', 'Member D'].map((member) => opinion(WishOpinionLevel.LOVE_IT, member));
    const server = serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON, opinions: agreed }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    Object.assign(server.wishes[0] ?? {}, { status: WishStatus.REJECTED });
    await choose('Kayak', /Mettre dans .*Retenue/);

    expect(await screen.findByText(/ne peut plus aller dans cette colonne/)).toBeTruthy();
    await expect.poll(() => shownIn('Refusée')).toEqual(['Kayak']);
  });

  it('offers the six types, after the wish to classify', async () => {
    renderTrips(serverWithWishes(kayak()), <TripWishes tripId={TRIP_ID} />);

    await press('Kayak', 'Modifier');

    const kinds = within(await screen.findByRole('combobox', { name: 'Type' })).getAllByRole('option');
    expect(kinds.map((kind) => kind.textContent)).toEqual([
      'À classer',
      'Temps',
      'Lieu',
      'Activité',
      'Transport',
      'Hébergement',
      'Thème',
    ]);
  });

  it('ignores what is not a wish dropped on a column', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    const dataTransfer = { types: ['Files'], getData: () => 'w-kayak' };
    const over = createEvent.dragOver(column('Retenue'), { dataTransfer });
    fireEvent(column('Retenue'), over);
    fireEvent.drop(column('Retenue'), { dataTransfer });

    expect(over.defaultPrevented).toBe(false);
    await settle();
    expect(server.clients.wishBoard.changeWishStatus).not.toHaveBeenCalled();
  });

  it('names the destination of an attached wish, wherever each of them is, then detaches it', async () => {
    renderTrips(serverWithWishes(kayak(), gulf()), <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', /Rattacher à .*Golfe du Morbihan/);
    expect(await within(cardOf('Kayak')).findByText(/Rattachée à .*Golfe du Morbihan/)).toBeTruthy();

    await choose('Golfe du Morbihan', /Mettre dans .*À travailler/);
    await expect.poll(() => shownIn('À travailler')).toEqual(['Golfe du Morbihan']);
    expect(shownIn('Nouvelle')).toEqual(['Kayak']);
    expect(within(cardOf('Kayak')).getByText(/Rattachée à .*Golfe du Morbihan/)).toBeTruthy();

    await choose('Kayak', 'Détacher de son lieu');
    await expect.poll(() => within(cardOf('Kayak')).queryByText(/Rattachée à/)).toBeNull();
  });

  it('shows only a destination and its wishes when asked, and everything again for a new wish', async () => {
    renderTrips(
      serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf', status: WishStatus.SELECTED }), nature()),
      <TripWishes tripId={TRIP_ID} />,
    );
    const limit = await screen.findByRole('combobox', { name: 'Montrer' });

    await userEvent.selectOptions(limit, 'Golfe du Morbihan');
    expect(shown()).toEqual(['Golfe du Morbihan', 'Kayak']);
    await userEvent.selectOptions(limit, 'Toutes les envies');
    expect(shown()).toEqual(['Golfe du Morbihan', 'Plutôt nature', 'Kayak']);

    await userEvent.selectOptions(limit, 'Golfe du Morbihan');
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    expect(await screen.findByRole('listitem', { name: 'Voile' })).toBeTruthy();
  });

  it('shows the whole board again when the destination it was limited to is deleted', async () => {
    renderTrips(serverWithWishes(gulf(), nature()), <TripWishes tripId={TRIP_ID} />);

    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Montrer' }), 'Golfe du Morbihan');
    expect(shown()).toEqual(['Golfe du Morbihan']);
    await choose('Golfe du Morbihan', 'Supprimer');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }));

    await expect.poll(shown).toEqual(['Plutôt nature']);
  });

  it('shows a wish whose destination is not there', async () => {
    const server = serverWithWishes(kayak(), nature());
    vi.mocked(server.clients.wishBoard.getWishBoard).mockImplementation(() =>
      Promise.resolve(
        create(GetWishBoardResponseSchema, {
          columns: [
            {
              status: WishStatus.NEW,
              wishes: [{ wishId: 'w-lost', tripId: TRIP_ID, text: 'Kayak', destinationId: 'w-unknown' }],
            },
          ],
        }),
      ),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    expect(await screen.findByRole('listitem', { name: 'Kayak' })).toBeTruthy();
  });

  it('does not offer to attach a wish to classify, nor a place', async () => {
    renderTrips(serverWithWishes(gulf(), wish('w1', 'Voile')), <TripWishes tripId={TRIP_ID} />);

    for (const name of ['Voile', 'Golfe du Morbihan']) {
      await press(name, 'Plus');
      expect(await screen.findByRole('menuitem', { name: 'Supprimer' })).toBeTruthy();
      expect(screen.queryByRole('menuitem', { name: /Rattacher/ })).toBeNull();
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => screen.queryByRole('menuitem')).toBeNull();
    }
  });

  it('warns before a new type detaches wishes', async () => {
    renderTrips(serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf' })), <TripWishes tripId={TRIP_ID} />);

    await press('Golfe du Morbihan', 'Modifier');
    const form = await screen.findByRole('form');
    expect(within(form).queryByText(/n’étant plus un lieu/)).toBeNull();
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Type' }), 'Thème');
    expect(within(form).getByText(/n’étant plus un lieu/)).toBeTruthy();
    expect(within(form).getByText('Kayak')).toBeTruthy();
    await userEvent.click(within(form).getByRole('button', { name: 'Annuler' }));

    await press('Kayak', 'Modifier');
    const kayakForm = await screen.findByRole('form');
    await userEvent.selectOptions(within(kayakForm).getByRole('combobox', { name: 'Type' }), 'Lieu');
    expect(within(kayakForm).getByText(/cette envie sera détachée/)).toBeTruthy();

    // Detached, or attached, while its form is open: the warning says what is true now.
    await choose('Kayak', 'Détacher de son lieu');
    await expect.poll(() => within(kayakForm).queryByText(/cette envie sera détachée/)).toBeNull();
    await choose('Kayak', /Rattacher à/);
    expect(await within(kayakForm).findByText(/cette envie sera détachée/)).toBeTruthy();
  });

  it('keeps what is typed in the form, whatever is asked on the other wishes', async () => {
    renderTrips(serverWithWishes(gulf(), kayak()), <TripWishes tripId={TRIP_ID} />);

    await press('Golfe du Morbihan', 'Modifier');
    const text = within(await screen.findByRole('form')).getByRole<HTMLInputElement>('textbox', { name: /^Envie/ });
    await userEvent.type(text, ' en juillet');

    await choose('Kayak', 'Supprimer');
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Annuler', hidden: true }),
    );
    await expect.poll(() => screen.queryByRole('alertdialog')).toBeNull();
    expect(text.isConnected).toBe(true);

    // The open form takes the focus instead of giving way to another.
    await press('Kayak', 'Modifier');
    expect(document.activeElement).toBe(text);
    expect(text.value).toBe('Golfe du Morbihan en juillet');
  });

  it('deletes a destination after a warning that names what it detaches', async () => {
    const server = serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf' }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Golfe du Morbihan', 'Supprimer');
    let dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/C’est définitif/)).toBeTruthy();
    expect(within(dialog).getByText('Kayak')).toBeTruthy();
    expect(within(dialog).queryByText(/Les avis/)).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(server.wishes).toHaveLength(2);

    await choose('Golfe du Morbihan', 'Supprimer');
    // Opened a second time, jsdom may keep the dialog hidden from screen readers; a browser does not.
    dialog = await screen.findByRole('alertdialog', { hidden: true });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer', hidden: true }));

    await expect.poll(() => server.wishes.map((stored) => stored.text)).toEqual(['Kayak']);
    await expect.poll(shown).toEqual(['Kayak']);
    await expect.poll(() => document.activeElement).toBe(changeButton('Kayak'));
  });

  it('says that deleting a wish deletes the opinions given on it', async () => {
    const server = serverWithWishes(
      kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT), opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', 'Supprimer');

    expect(within(await screen.findByRole('alertdialog')).getByText(/Les avis donnés/)).toBeTruthy();
  });

  it('says that deleting a wish deletes its questions and their answers', async () => {
    const server = serverWithWishes(kayak({ questions: [question('q1', 'Est-ce ouvert en août ?')] }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', 'Supprimer');

    expect(within(await screen.findByRole('alertdialog')).getByText(/Ses questions et leurs réponses/)).toBeTruthy();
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

    expect(await screen.findByText(/Ce lieu n’existe plus/)).toBeTruthy();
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
    await choose('Kayak', /Mettre dans .*À travailler/);

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(shownIn('Nouvelle')).toEqual(['Kayak', 'Plutôt nature']);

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

describe('The opinions on the board', () => {
  it('shows the score, how many gave each opinion, who, and their comments', async () => {
    renderTrips(
      serverWithWishes(
        kayak({
          opinions: [
            opinion(WishOpinionLevel.FINE_BY_ME),
            opinion(WishOpinionLevel.MUST_HAVE, 'Member B', 'Depuis toujours'),
            opinion(WishOpinionLevel.FINE_BY_ME, 'Member C'),
          ],
        }),
      ),
      <TripWishes tripId={TRIP_ID} />,
    );

    const card = await screen.findByRole('listitem', { name: 'Kayak' });

    expect(within(card).getByText(/^Score.*8/)).toBeTruthy();
    const opinions = within(within(card).getByRole('list', { name: 'Avis du groupe' })).getAllByRole('listitem');
    expect(opinions.map((item) => item.textContent)).toEqual([
      expect.stringMatching(/Indispensable.*1.*Member B.*Depuis toujours/),
      expect.stringMatching(/Ça me va.*2.*Vous.*Member C/),
    ]);
  });

  it('gives an opinion, replaces it, then withdraws it', async () => {
    const server = serverWithWishes(kayak({ opinions: [opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await save(await judge('Kayak', 'J’adore'));
    expect(await within(cardOf('Kayak')).findByText(/^Score.*5/)).toBeTruthy();
    expect(within(cardOf('Kayak')).getByText('Vous')).toBeTruthy();
    await expect.poll(() => document.activeElement).toBe(changeButton('Kayak'));

    await save(await judge('Kayak', 'Pas pour moi'));
    expect(await within(cardOf('Kayak')).findByText(/^Score.*2/)).toBeTruthy();
    expect(within(cardOf('Kayak')).queryByText(/J’adore/)).toBeNull();

    await press('Kayak', 'Changer mon avis');
    await userEvent.click(await screen.findByRole('button', { name: 'Retirer mon avis', hidden: true }));
    await expect.poll(() => within(cardOf('Kayak')).queryByText('Vous')).toBeNull();
    expect(within(cardOf('Kayak')).getByText('Member B')).toBeTruthy();
  });

  it('asks a question that depends on the opinion, and keeps the comment from one to the other', async () => {
    const server = serverWithWishes(kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT, '', 'Le calme')] }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    const dialog = await judge('Kayak', 'Pas pour moi');
    const comment = within(dialog).getByRole<HTMLInputElement>('textbox', { name: /Qu’est-ce qui vous gêne/ });
    expect(comment.value).toBe('Le calme');
    expect(within(dialog).getByText(/Tout le groupe lira ce commentaire/)).toBeTruthy();
    await userEvent.clear(comment);
    await userEvent.type(comment, 'J’ai le mal de mer');
    await save(dialog);

    expect(await within(cardOf('Kayak')).findByText(/Vous.*J’ai le mal de mer/)).toBeTruthy();
  });

  it('refuses a condition that is not said, then shows it on the wish', async () => {
    renderTrips(serverWithWishes(kayak()), <TripWishes tripId={TRIP_ID} />);

    const dialog = await judge('Kayak', 'Oui, mais…');
    await save(dialog);
    expect(await within(dialog).findByText('Dites à quelle condition.')).toBeTruthy();

    await userEvent.type(within(dialog).getByRole('textbox', { name: /À quelle condition/ }), 'Pas le matin{Enter}');

    expect(await within(cardOf('Kayak')).findByText(/^\W*Vous.*Pas le matin/)).toBeTruthy();
  });

  it('asks to choose an opinion first', async () => {
    renderTrips(serverWithWishes(kayak()), <TripWishes tripId={TRIP_ID} />);

    await press('Kayak', 'Donner mon avis');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Retirer mon avis' })).toBeNull();
    await save(dialog);

    expect(await within(dialog).findByText('Choisissez un avis.')).toBeTruthy();
  });

  it('names the three must-haves of the user when a fourth is refused', async () => {
    const mine = { opinions: [opinion(WishOpinionLevel.MUST_HAVE)] };
    renderTrips(
      serverWithWishes(
        wish('w1', 'Phare', mine),
        wish('w2', 'Voile', mine),
        wish('w3', 'Marché', { ...mine, status: WishStatus.SELECTED }),
        wish('w4', 'Musée', { opinions: [opinion(WishOpinionLevel.MUST_HAVE, 'Member B')] }),
        wish('w5', 'Plongée', { ...mine, status: WishStatus.REJECTED }),
        kayak(),
      ),
      <TripWishes tripId={TRIP_ID} />,
    );

    const dialog = await judge('Kayak', 'Indispensable');
    await save(dialog);

    expect(await within(dialog).findByText(/déjà trois envies indispensables/)).toBeTruthy();
    expect(
      within(dialog)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Phare', 'Voile', 'Marché']);
  });

  it('names who cannot do without a wish before rejecting it, and leaves it there on "Annuler"', async () => {
    const server = serverWithWishes(
      kayak({ status: WishStatus.TO_WORK_ON, opinions: [opinion(WishOpinionLevel.MUST_HAVE, 'Member B')] }),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', /Mettre dans .*Refusée/);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Member B')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    await expect.poll(() => screen.queryByRole('alertdialog')).toBeNull();
    expect(shownIn('À travailler')).toEqual(['Kayak']);
    expect(server.clients.wishBoard.changeWishStatus).not.toHaveBeenCalled();
  });

  // Apart from the test above: a dialog opened right after another one may stay hidden from screen readers in jsdom.
  it('rejects a must-have dropped in the column once the user confirms', async () => {
    const server = serverWithWishes(
      kayak({ status: WishStatus.TO_WORK_ON, opinions: [opinion(WishOpinionLevel.MUST_HAVE, 'Member B')] }),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    drag('Kayak', 'Refusée');
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Member B')).toBeTruthy();
    expect(server.clients.wishBoard.changeWishStatus).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Refuser l’envie' }));

    await expect.poll(() => shownIn('Refusée')).toEqual(['Kayak']);
  });

  it('asks the same when the wish became a must-have since the board was read', async () => {
    const server = serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    server.wishes[0]?.opinions.push(opinion(WishOpinionLevel.MUST_HAVE, 'Member B'));
    await choose('Kayak', /Mettre dans .*Refusée/);

    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText('Member B')).toBeTruthy();
    expect(server.wishes[0]?.status).toBe(WishStatus.TO_WORK_ON);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Refuser l’envie' }));
    await expect.poll(() => shownIn('Refusée')).toEqual(['Kayak']);
  });

  it('does not reject a wish when it cannot say for whom it is a must-have', async () => {
    const server = serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON }));
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    server.wishes[0]?.opinions.push(opinion(WishOpinionLevel.MUST_HAVE, 'Member B'));
    vi.mocked(server.clients.wishBoard.getWishBoard).mockRejectedValue(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );
    await choose('Kayak', /Mettre dans .*Refusée/);

    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Refuser l’envie' }).disabled).toBe(true);
  });

  it('says that the wish no longer exists when it was deleted while its rejection was confirmed', async () => {
    const server = serverWithWishes(
      kayak({ status: WishStatus.TO_WORK_ON, opinions: [opinion(WishOpinionLevel.MUST_HAVE, 'Member B')] }),
      nature(),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', /Mettre dans .*Refusée/);
    const dialog = await screen.findByRole('alertdialog');
    server.wishes.splice(0, 1);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Refuser l’envie' }));

    await expect.poll(() => screen.queryByRole('listitem', { name: 'Kayak', hidden: true })).toBeNull();
    expect(within(dialog).getByText('Cette envie n’existe plus.')).toBeTruthy();
  });

  it('does not offer to reject again a wish another member selected while its rejection was confirmed', async () => {
    const server = serverWithWishes(
      kayak({ status: WishStatus.TO_WORK_ON, opinions: [opinion(WishOpinionLevel.MUST_HAVE, 'Member B')] }),
    );
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    await choose('Kayak', /Mettre dans .*Refusée/);
    const dialog = await screen.findByRole('alertdialog');
    Object.assign(server.wishes[0] ?? {}, { status: WishStatus.SELECTED });
    const confirm = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Refuser l’envie' });
    await userEvent.click(confirm);

    expect(await within(dialog).findByText(/ne peut plus aller dans cette colonne/)).toBeTruthy();
    expect(confirm.disabled).toBe(true);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    await expect.poll(() => shownIn('Retenue')).toEqual(['Kayak']);
  });

  it('stays open while the opinion is sent, to say why it fails', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    const fail = holdNextAnswer(server.clients.wishBoard.giveWishOpinion);

    const dialog = await judge('Kayak', 'J’adore');
    await save(dialog);
    await userEvent.keyboard('{Escape}');
    fail();

    expect(await within(dialog).findByText(/Le serveur ne répond pas/)).toBeTruthy();
  });

  it('says that a move failed even when a wish was noted meanwhile', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    const fail = holdNextAnswer(server.clients.wishBoard.changeWishStatus);

    await choose('Kayak', /Mettre dans .*À travailler/);
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    await screen.findByRole('listitem', { name: 'Voile' });
    fail();

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
  });

  it('keeps the opinion being given when the server does not answer', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    const dialog = await judge('Kayak', 'J’adore');
    await userEvent.type(within(dialog).getByRole('textbox'), 'Le calme');
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await save(dialog);

    expect(await within(dialog).findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(within(dialog).getByRole<HTMLInputElement>('textbox').value).toBe('Le calme');
    expect(server.wishes[0]?.opinions).toEqual([]);
  });

  it('says that the wish no longer exists when it was deleted while the opinion was given', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);

    const dialog = await judge('Kayak', 'J’adore');
    server.wishes.splice(0);
    await save(dialog);

    expect(await within(dialog).findByText('Cette envie n’existe plus.')).toBeTruthy();
  });
});

describe('TripDetails with wishes', () => {
  it('says that the trip no longer exists when it was deleted while a wish was noted', async () => {
    const server = serverWithWishes();
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nouvelle envie' }), 'Kayak');
    server.trips.splice(0, 1);
    await userEvent.click(screen.getByRole('button', { name: 'Noter l’envie' }));

    expect(await screen.findByText('Ce voyage n’existe plus.')).toBeTruthy();
    await expect.poll(() => screen.queryByRole('textbox', { name: 'Nouvelle envie' })).toBeNull();
  });

  it('says that the trip no longer exists when it was deleted while a wish was moved', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    server.trips.splice(0);
    server.wishes.splice(0);
    await choose('Kayak', /Mettre dans .*À travailler/);

    expect(await screen.findByText('Ce voyage n’existe plus.')).toBeTruthy();
    await expect.poll(() => screen.queryByRole('textbox', { name: 'Nouvelle envie' })).toBeNull();
  });

  it('says that deleting the trip deletes its wishes', async () => {
    const server = serverWithWishes(kayak(), nature(), gulf());
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);

    await openTripSettings();
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce voyage', hidden: true }));
    const dialog = await screen.findByRole('alertdialog', { hidden: true });
    expect(within(dialog).getByText(/le voyage et ses envies disparaîtront/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer', hidden: true }));

    await expect.poll(() => server.wishes).toEqual([]);
  });
});
