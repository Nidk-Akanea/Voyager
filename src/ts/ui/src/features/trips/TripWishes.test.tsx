// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { act, createEvent, fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  Code,
  GetWishBoardResponseSchema,
  WishDurationKind,
  WishDurationSchema,
  WishKind,
  WishOpinionLevel,
  WishPeriodSchema,
  WishSeason,
  WishStatus,
} from '@voyager/grpc-client';

import { BackdropUrlContext } from '../../app/ambience/ambienceContext';
import { imageOf } from './testing/fakeImages';
import { question } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { opinion, storedWish, type StoredWish } from './testing/fakeWishes';
import { openTripSettings } from './testing/openTripPanel';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { showRejectedWishes } from './testing/showRejectedWishes';
import { WishesTab } from './testing/WishesTab';
import { TripDetails } from './TripDetails';

const TRIP_ID = 't1';
/** What shows the members of the group on a card. */
const AGREEMENT = said(/^D’accord/);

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

function openButton(name: string): HTMLElement {
  return within(cardOf(name)).getByRole('button', { name });
}

/** What the card of a wish only shows by icons: its type, and for whom it is a must-have. */
function described(name: string, description: string | RegExp): HTMLElement {
  return within(cardOf(name)).getByRole('button', { name, description: said(description) });
}

/** The page of a wish, which says all the group says of it. */
async function openPage(name: string) {
  await userEvent.click(openButton(name));
  return within(screen.getByRole('article'));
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

/** Every wish shown, column after column, but the rejected ones. */
function shown(): (string | null)[] {
  return ['Nouvelles', 'À travailler', 'Retenues'].flatMap(shownIn);
}

/** Opens the opinion of the user on a wish, and chooses one. */
async function judge(name: string, level: string): Promise<HTMLElement> {
  await choose(name, /mon avis$/);
  // Opened a second time, jsdom keeps the dialog hidden from screen readers; a browser does not.
  const dialog = await screen.findByRole('dialog', { hidden: true });
  await userEvent.click(within(dialog).getByRole('radio', { name: level, hidden: true }));
  return dialog;
}

/** The opinions the card of a wish offers in one click. */
function opinionButtons(name: string): (string | null)[] {
  const choice = within(cardOf(name)).queryByRole('group', { name: said(`Mon avis sur « ${name} »`) });
  return choice === null
    ? []
    : [...choice.querySelectorAll('button')].map((button) => button.getAttribute('aria-label'));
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
  it('only asks for a wish when the trip has none, then shows the one noted, to classify', async () => {
    const server = serverWithWishes();
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    expect(await screen.findByRole('heading', { name: 'De quoi avez-vous envie ?' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Nouvelles' })).toBeNull();

    const text = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });
    await userEvent.type(text, 'Golfe du Morbihan{Enter}');

    await screen.findByRole('listitem', { name: 'Golfe du Morbihan' });
    expect(described('Golfe du Morbihan', 'À classer')).toBeTruthy();
    expect(shownIn('Nouvelles')).toEqual(['Golfe du Morbihan']);
    // Ready for the next one.
    await expect.poll(() => text.value).toBe('');
    expect(document.activeElement).toBe(text);
  });

  it('notes a wish with the type chosen from the list, asks for it, then starts again without a type', async () => {
    const server = serverWithWishes(nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    const text = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });
    await userEvent.type(text, 'Donnant');

    await userEvent.click(screen.getByRole('button', { name: 'Choisir le type de l’envie' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual([
      'Un lieu',
      'Une activité',
      'Un moment',
      'Un hébergement',
      'Un transport',
      'Un thème',
    ]);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Un lieu' }));

    // What was written stays, and the keyboard is back there.
    expect(text.value).toBe('Donnant');
    expect(text.placeholder).toBe('Quel lieu ?');
    await expect.poll(() => document.activeElement).toBe(text);
    await userEvent.click(screen.getByRole('button', { name: 'Noter' }));

    await screen.findByRole('listitem', { name: 'Donnant' });
    expect(described('Donnant', 'Lieu')).toBeTruthy();
    await expect.poll(() => text.value).toBe('');
    expect(text.placeholder).toBe('De quoi avez-vous envie ?');
    expect(screen.queryByRole('button', { name: 'Un lieu' })).toBeNull();
    expect(document.activeElement).toBe(text);
  });

  it('changes the type of the wish being noted, or takes it away', async () => {
    const server = serverWithWishes(nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Choisir le type de l’envie' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Un lieu' }));

    await userEvent.click(screen.getByRole('button', { name: 'Un lieu' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Une activité' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Une activité' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sans type' }));

    expect(await screen.findByRole('button', { name: 'Choisir le type de l’envie' })).toBeTruthy();
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    await screen.findByRole('listitem', { name: 'Voile' });
    expect(described('Voile', 'À classer')).toBeTruthy();
  });

  it('notes the first wish of a trip from a shortcut, then shows the board', async () => {
    const server = serverWithWishes();
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Une activité', pressed: false }));
    await userEvent.keyboard('Kayak{Enter}');

    await screen.findByRole('listitem', { name: 'Kayak' });
    expect(described('Kayak', 'Activité')).toBeTruthy();
    expect(shownIn('Nouvelles')).toEqual(['Kayak']);
    expect(screen.queryByRole('heading', { name: 'De quoi avez-vous envie ?' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nouvelle envie' }));
  });

  it('keeps the text and the type of a wish that could not be noted', async () => {
    const server = serverWithWishes(nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Choisir le type de l’envie' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Une activité' }));
    const text = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });
    await userEvent.type(text, 'Kayak');

    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(text.value).toBe('Kayak');
    expect(screen.getByRole('button', { name: 'Une activité' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Noter' }));
    await screen.findByRole('listitem', { name: 'Kayak' });
    expect(described('Kayak', 'Activité')).toBeTruthy();
    expect(server.wishes).toHaveLength(2);
  });

  it('keeps what is being noted while a board that could never be read is read again', async () => {
    const server = serverWithWishes();
    vi.mocked(server.clients.wishBoard.getWishBoard).mockRejectedValue(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Choisir le type de l’envie' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Une activité' }));
    const text = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });

    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.type(text, 'Kayak{Enter}');
    await expect.poll(() => server.clients.wishBoard.getWishBoard).toHaveBeenCalledTimes(2);
    await settle();

    expect(screen.getByRole('textbox', { name: 'Nouvelle envie' })).toBe(text);
    expect(text.value).toBe('Kayak');
    expect(screen.getByRole('button', { name: 'Une activité' })).toBeTruthy();
  });

  it('does not send the keyboard to the rejected wishes when a wish leaves the board for another reason', async () => {
    renderTrips(
      serverWithWishes(
        gulf(),
        kayak({ destinationId: 'w-gulf' }),
        wish('w1', 'Voile', { kind: WishKind.ACTIVITY, destinationId: 'w-gulf', status: WishStatus.REJECTED }),
      ),
      <WishesTab tripId={TRIP_ID} />,
    );
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Montrer' }), 'Golfe du Morbihan');

    await choose('Kayak', 'Détacher de son lieu');

    await expect.poll(shown).toEqual(['Golfe du Morbihan']);
    await settle();
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: '1 envie refusée' }));
  });

  it('shows where to drop a wish to reject it only while it can be', async () => {
    const server = serverWithWishes(kayak(), wish('w1', 'Voile', { status: WishStatus.TO_WORK_ON }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Voile' });
    const dataTransfer = { clearData: () => undefined, setData: () => undefined };

    fireEvent.dragStart(cardOf('Kayak'), { dataTransfer });
    expect(screen.queryByRole('region', { name: 'Refusées' })).toBeNull();
    fireEvent.dragEnd(cardOf('Kayak'), { dataTransfer });

    fireEvent.dragStart(cardOf('Voile'), { dataTransfer });
    expect(within(column('Refusées')).getByText('Déposer ici pour refuser l’envie')).toBeTruthy();
    fireEvent.dragEnd(cardOf('Voile'), { dataTransfer });
    expect(screen.queryByRole('region', { name: 'Refusées' })).toBeNull();

    expect(drag('Voile', 'Refusées').accepted).toBe(true);
    // Out of sight now: the keyboard goes to what shows it.
    const button = await screen.findByRole('button', { name: '1 envie refusée' });
    await expect.poll(() => document.activeElement).toBe(button);
    expect(screen.queryByRole('region', { name: 'Refusées' })).toBeNull();
  });

  it('puts a rejected wish back to work, and hides the rejected ones again once there is none', async () => {
    const server = serverWithWishes(kayak({ status: WishStatus.REJECTED }), nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await showRejectedWishes('1 envie refusée');

    await choose('Kayak', /Mettre dans .*À travailler/);

    await expect.poll(() => shownIn('À travailler')).toEqual(['Kayak']);
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
    expect(screen.queryByRole('button', { name: /refusée/ })).toBeNull();
  });

  it('gives each new wish its own identifier', async () => {
    const server = serverWithWishes();
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    const text = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' });

    for (const name of ['Kayak', 'Voile']) {
      await userEvent.type(text, `${name}{Enter}`);
      await screen.findByRole('listitem', { name });
      await expect.poll(() => text.value).toBe('');
    }

    expect(new Set(server.wishes.map((noted) => noted.id)).size).toBe(2);
  });

  it('names the author of a wish on its page, and says when they are a former member', async () => {
    const server = serverWithWishes(
      wish('w1', 'Voile', { notedByMe: false, authorName: 'Member B' }),
      wish('w2', 'Phare', { notedByMe: false, authorName: '' }),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await screen.findByRole('listitem', { name: 'Voile' });
    const page = await openPage('Voile');
    expect(page.getByText(/Member B/)).toBeTruthy();
    await userEvent.click(page.getByRole('button', { name: 'Retour au tableau' }));
    expect((await openPage('Phare')).getByText(/ancien membre.*20 décembre 2026/)).toBeTruthy();
  });

  it('says why a wish is refused', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nouvelle envie' }), '{Enter}');
    expect(await screen.findByText('Le texte de l’envie est obligatoire.')).toBeTruthy();
    expect(server.wishes.map((stored) => stored.text)).toEqual(['Kayak']);
  });

  it('opens the page of a wish from anywhere on its card, and comes back there', async () => {
    renderTrips(serverWithWishes(kayak(), nature()), <WishesTab tripId={TRIP_ID} />);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nouvelle envie' }), 'Voi');

    await userEvent.click(cardOf('Kayak'));

    const page = within(screen.getByRole('article'));
    expect(document.activeElement).toBe(page.getByRole('heading', { name: 'Kayak' }));
    expect(page.getByText(/Notée par vous/)).toBeTruthy();
    expect(screen.queryByRole('listitem', { name: 'Kayak' })).toBeNull();

    await userEvent.click(page.getByRole('button', { name: 'Retour au tableau' }));
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle envie' }).value).toBe('Voi');

    await press('Kayak', 'Plus');
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('shows the first image of a wish, the small one on a line and the full one on a poster', async () => {
    const images = [imageOf('i1'), imageOf('i2')];
    const server = serverWithWishes(
      kayak({ images }),
      wish('w1', 'Voile', { images: [imageOf('i3')], status: WishStatus.TO_WORK_ON }),
      wish('w2', 'Phare', { status: WishStatus.TO_WORK_ON }),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    const shownOn = (name: string) => cardOf(name).querySelector('img')?.src ?? '';
    await expect.poll(() => shownOn('Kayak')).toContain(btoa('thumbnail i1'));
    await expect.poll(() => shownOn('Voile')).toContain(btoa('image i3'));
    expect(cardOf('Phare').querySelector('img')).toBeNull();
    expect(server.clients.wishImages.getWishImage).toHaveBeenCalledTimes(2);
  });

  it('only loads an image once its card comes close to the screen', async () => {
    let scrollThere: () => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: readonly { isIntersecting: boolean }[]) => void) {
          callback([{ isIntersecting: false }]);
          scrollThere = () => {
            callback([{ isIntersecting: true }]);
          };
        }
        observe() {
          // The test says when.
        }
        disconnect() {
          // Nothing to disconnect.
        }
      },
    );
    try {
      const server = serverWithWishes(kayak({ images: [imageOf('i1')] }));
      renderTrips(server, <WishesTab tripId={TRIP_ID} />);
      await screen.findByRole('listitem', { name: 'Kayak' });
      await settle();
      expect(server.clients.wishImages.getWishImage).not.toHaveBeenCalled();

      act(scrollThere);
      await expect.poll(() => cardOf('Kayak').querySelector('img')).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('shows a wish whose image cannot be drawn as one without an image', async () => {
    renderTrips(serverWithWishes(kayak({ images: [imageOf('i1')] })), <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });
    await expect.poll(() => cardOf('Kayak').querySelector('img')).not.toBeNull();

    fireEvent.error(cardOf('Kayak').querySelector('img') ?? document.body);

    expect(cardOf('Kayak').querySelector('img')).toBeNull();
    expect(described('Kayak', 'Activité')).toBeTruthy();
  });

  it('reads again, back in the window, an image the server could not give', async () => {
    const server = serverWithWishes(kayak({ images: [imageOf('i1')] }));
    vi.mocked(server.clients.wishImages.getWishImage).mockRejectedValueOnce(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });
    await expect.poll(() => vi.mocked(server.clients.wishImages.getWishImage).mock.calls.length).toBe(1);
    await settle();
    expect(cardOf('Kayak').querySelector('img')).toBeNull();

    window.dispatchEvent(new Event('visibilitychange'));

    await expect.poll(() => cardOf('Kayak').querySelector('img')).not.toBeNull();
  });

  it('shows the image of the trip, in the color of the type and with its logo, on a poster without an image', async () => {
    renderTrips(
      serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON })),
      <BackdropUrlContext.Provider value="data:image/webp;base64,sea">
        <WishesTab tripId={TRIP_ID} />
      </BackdropUrlContext.Provider>,
    );

    const ofTrip = (await screen.findByRole('listitem', { name: 'Kayak' })).querySelector('img');
    expect(ofTrip?.src).toBe('data:image/webp;base64,sea');
    const tint = ofTrip?.nextElementSibling;
    expect(tint instanceof HTMLElement ? tint.style.backgroundColor : '').not.toBe('');
    expect(tint?.nextElementSibling?.querySelector('svg')).not.toBeNull();
  });

  it('keeps the focus on a wish another member moves', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });
    openButton('Kayak').focus();

    server.wishes[0] = { ...kayak(), status: WishStatus.TO_WORK_ON };
    window.dispatchEvent(new Event('visibilitychange'));

    await expect.poll(() => shownIn('À travailler')).toEqual(['Kayak']);
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
  });

  it('does not show the name of the menu again once it is closed from elsewhere', async () => {
    renderTrips(serverWithWishes(kayak()), <WishesTab tripId={TRIP_ID} />);
    const more = within(await screen.findByRole('listitem', { name: 'Kayak' })).getByRole('button', { name: 'Plus' });

    await userEvent.hover(more);
    expect(await screen.findByRole('tooltip')).toBeTruthy();
    await userEvent.click(more);
    await screen.findByRole('menuitem', { name: 'Supprimer' });
    await userEvent.unhover(more);
    await userEvent.click(document.body);

    await expect.poll(() => screen.queryByRole('menuitem')).toBeNull();
    await settle();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('says when, for a time', async () => {
    const duration = create(WishDurationSchema, { kind: WishDurationKind.WEEK });
    const period = create(WishPeriodSchema, { part: { case: 'season', value: WishSeason.SUMMER }, year: 2027 });
    renderTrips(
      serverWithWishes(wish('w1', 'Une semaine en été', { kind: WishKind.TIME, period, duration })),
      <WishesTab tripId={TRIP_ID} />,
    );

    await screen.findByRole('listitem', { name: 'Une semaine en été' });
    expect(within(cardOf('Une semaine en été')).getByText(said('été 2027, une semaine'))).toBeTruthy();
  });

  it('has three columns, and the rejected wishes behind a button, which say how many wishes it has and puts the best score first', async () => {
    renderTrips(
      serverWithWishes(
        wish('w-lighthouse', 'Phare', { opinions: [opinion(WishOpinionLevel.FINE_BY_ME)] }),
        wish('w-sailing', 'Voile', { opinions: [opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
        kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT), opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
        wish('w-nature', 'Plutôt nature', { status: WishStatus.REJECTED }),
      ),
      <WishesTab tripId={TRIP_ID} />,
    );
    await screen.findByRole('listitem', { name: 'Kayak' });

    expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
      'Nouvelles 3',
      'À travailler 0',
      'Retenues 0',
    ]);
    expect(shownIn('Nouvelles')).toEqual(['Kayak', 'Phare', 'Voile']);
    expect(screen.queryByRole('listitem', { name: 'Plutôt nature' })).toBeNull();
    await showRejectedWishes('1 envie refusée');
    expect(shownIn('Refusées')).toEqual(['Plutôt nature']);
  });

  it('moves a wish to another column by its menu, where it keeps its opinions', async () => {
    const server = serverWithWishes(kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT, 'Member B')] }), nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', /Mettre dans .*À travailler/);

    await expect.poll(() => shownIn('À travailler')).toEqual(['Kayak']);
    expect(server.wishes[0]?.opinions).toHaveLength(1);
    // Its card is drawn anew in the other column: the member keeps their place.
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
  });

  it('moves a wish to the column it is dropped on', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    // Nothing but the wish goes with it: another program would read the rest.
    expect(drag('Kayak', 'À travailler')).toEqual({ accepted: true, types: ['application/x-voyager-wish'] });
    await expect.poll(() => shownIn('À travailler')).toEqual(['Kayak']);
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));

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
      <WishesTab tripId={TRIP_ID} />,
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

    expect(drag('Kayak', 'Retenues').accepted).toBe(false);
    expect(drag('Voile', 'Nouvelles').accepted).toBe(false);
  });

  it('says that a wish can no longer go there when another member moved it meanwhile', async () => {
    const agreed = ['Member B', 'Member C', 'Member D'].map((member) => opinion(WishOpinionLevel.LOVE_IT, member));
    const server = serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON, opinions: agreed }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    Object.assign(server.wishes[0] ?? {}, { status: WishStatus.REJECTED });
    await choose('Kayak', /Mettre dans .*Retenue/);

    expect(await screen.findByText(/ne peut plus aller dans cette colonne/)).toBeTruthy();
    await showRejectedWishes('1 envie refusée');
    expect(shownIn('Refusées')).toEqual(['Kayak']);
  });

  it('ignores what is not a wish dropped on a column', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    const dataTransfer = { types: ['Files'], getData: () => 'w-kayak' };
    const over = createEvent.dragOver(column('Retenues'), { dataTransfer });
    fireEvent(column('Retenues'), over);
    fireEvent.drop(column('Retenues'), { dataTransfer });

    expect(over.defaultPrevented).toBe(false);
    await settle();
    expect(server.clients.wishBoard.changeWishStatus).not.toHaveBeenCalled();
  });

  it('names the destination of an attached wish, wherever each of them is, then detaches it', async () => {
    renderTrips(serverWithWishes(kayak(), gulf()), <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', /Rattacher à .*Golfe du Morbihan/);
    expect(await within(cardOf('Kayak')).findByText('Golfe du Morbihan')).toBeTruthy();

    await choose('Golfe du Morbihan', /Mettre dans .*À travailler/);
    await expect.poll(() => shownIn('À travailler')).toEqual(['Golfe du Morbihan']);
    expect(shownIn('Nouvelles')).toEqual(['Kayak']);
    expect(within(cardOf('Kayak')).getByText('Golfe du Morbihan')).toBeTruthy();

    await choose('Kayak', 'Détacher de son lieu');
    await expect.poll(() => within(cardOf('Kayak')).queryByText('Golfe du Morbihan')).toBeNull();
  });

  it('shows only a destination and its wishes when asked, and everything again for a new wish', async () => {
    renderTrips(
      serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf', status: WishStatus.SELECTED }), nature()),
      <WishesTab tripId={TRIP_ID} />,
    );
    const limit = await screen.findByRole('combobox', { name: 'Montrer' });

    await userEvent.selectOptions(limit, 'Golfe du Morbihan');
    expect(shown()).toEqual(['Golfe du Morbihan', 'Kayak']);
    await userEvent.selectOptions(limit, 'Tous les lieux');
    expect(shown()).toEqual(['Golfe du Morbihan', 'Plutôt nature', 'Kayak']);

    await userEvent.selectOptions(limit, 'Golfe du Morbihan');
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    expect(await screen.findByRole('listitem', { name: 'Voile' })).toBeTruthy();
  });

  it('shows the whole board again when the destination it was limited to is deleted', async () => {
    renderTrips(serverWithWishes(gulf(), nature()), <WishesTab tripId={TRIP_ID} />);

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
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    expect(await screen.findByRole('listitem', { name: 'Kayak' })).toBeTruthy();
  });

  it('does not offer to attach a wish to classify, nor a place', async () => {
    renderTrips(serverWithWishes(gulf(), wish('w1', 'Voile')), <WishesTab tripId={TRIP_ID} />);

    for (const name of ['Voile', 'Golfe du Morbihan']) {
      await press(name, 'Plus');
      expect(await screen.findByRole('menuitem', { name: 'Supprimer' })).toBeTruthy();
      expect(screen.queryByRole('menuitem', { name: /Rattacher/ })).toBeNull();
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => screen.queryByRole('menuitem')).toBeNull();
    }
  });

  it('deletes a destination after a warning that names what it detaches', async () => {
    const server = serverWithWishes(gulf(), kayak({ destinationId: 'w-gulf' }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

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
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
  });

  it('says that deleting a wish deletes the opinions given on it', async () => {
    const server = serverWithWishes(
      kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT), opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', 'Supprimer');

    expect(within(await screen.findByRole('alertdialog')).getByText(/Les avis donnés/)).toBeTruthy();
  });

  it('says that deleting a wish deletes its questions and their answers', async () => {
    const server = serverWithWishes(kayak({ questions: [question('q1', 'Est-ce ouvert en août ?')] }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', 'Supprimer');

    expect(within(await screen.findByRole('alertdialog')).getByText(/Ses questions et leurs réponses/)).toBeTruthy();
  });

  it('says that the destination was deleted meanwhile, and leaves the wish where it was', async () => {
    const server = serverWithWishes(kayak(), gulf());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await screen.findByRole('listitem', { name: 'Kayak' });
    server.wishes.splice(1, 1);
    await choose('Kayak', /Rattacher à/);

    expect(await screen.findByText(/Ce lieu n’existe plus/)).toBeTruthy();
    await expect.poll(shown).toEqual(['Kayak']);
  });

  it('shows a wish whose answer was lost, without noting it twice', async () => {
    const server = serverWithWishes();
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Nouvelle envie' }), 'Kayak');
    server.loseNextAnswer = true;
    await userEvent.click(screen.getByRole('button', { name: 'Noter' }));
    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(await screen.findByRole('listitem', { name: 'Kayak' })).toBeTruthy();

    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), '{Enter}');

    await expect.poll(() => screen.queryByText(/Le serveur ne répond pas/)).toBeNull();
    expect(server.wishes).toHaveLength(1);
  });

  it('says that the server does not answer, and changes nothing', async () => {
    const server = serverWithWishes(kayak(), nature());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await screen.findByRole('listitem', { name: 'Kayak' });
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await choose('Kayak', /Mettre dans .*À travailler/);

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(shownIn('Nouvelles')).toEqual(['Kayak', 'Plutôt nature']);

    // Everything works again, and the failure goes away with the next success, whatever it is.
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    expect(await screen.findByRole('listitem', { name: 'Voile' })).toBeTruthy();
    await expect.poll(() => screen.queryByText(/Le serveur ne répond pas/)).toBeNull();
  });

  it('says that the server does not answer when a wish is deleted', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', 'Supprimer');
    const dialog = await screen.findByRole('alertdialog');
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer', hidden: true }));
    expect(await within(dialog).findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(server.wishes).toHaveLength(1);
  });

  it('notes a new wish when the text changed after a lost answer', async () => {
    const server = serverWithWishes();
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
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
  it('are all on the page of the wish: the score, how many gave each one, who, and their comments', async () => {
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
      <WishesTab tripId={TRIP_ID} />,
    );

    await screen.findByRole('listitem', { name: 'Kayak' });
    // The card only says for whom it is a must-have.
    expect(described('Kayak', /Indispensable pour : Member B$/)).toBeTruthy();
    const page = await openPage('Kayak');

    expect(page.getByText(/^Score.*8/)).toBeTruthy();
    const opinions = within(page.getByRole('list', { name: 'Avis du groupe' })).getAllByRole('listitem');
    expect(opinions.map((item) => item.textContent)).toEqual([
      expect.stringMatching(/Indispensable.*1.*Member B.*Depuis toujours/),
      expect.stringMatching(/Ça me va.*2.*Vous.*Member C/),
    ]);
  });

  it('gives an opinion in one click on a card, which then shows the members', async () => {
    const server = serverWithWishes(kayak({ opinions: [opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });
    expect(opinionButtons('Kayak')).toEqual(['Indispensable', 'J’adore', 'Ça me va', 'Oui, mais…', 'Pas pour moi']);

    await press('Kayak', 'J’adore');

    expect(await within(cardOf('Kayak')).findByRole('button', { name: AGREEMENT })).toBeTruthy();
    expect(opinionButtons('Kayak')).toEqual([]);
    expect(server.wishes[0]?.opinions).toContainEqual(opinion(WishOpinionLevel.LOVE_IT));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
  });

  it('changes an opinion from the menu, then withdraws it', async () => {
    const server = serverWithWishes(
      kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT), opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')] }),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await save(await judge('Kayak', 'Pas pour moi'));
    await expect.poll(() => server.wishes[0]?.opinions).toContainEqual(opinion(WishOpinionLevel.NOT_FOR_ME));
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));

    await choose('Kayak', 'Changer mon avis');
    await userEvent.click(await screen.findByRole('button', { name: 'Retirer mon avis', hidden: true }));
    await expect.poll(() => opinionButtons('Kayak')).toHaveLength(5);
    expect(server.wishes[0]?.opinions).toEqual([opinion(WishOpinionLevel.FINE_BY_ME, 'Member B')]);
  });

  it('gives an opinion with the keyboard alone', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    within(cardOf('Kayak')).getByRole('button', { name: 'J’adore' }).focus();
    await userEvent.keyboard('{Enter}');

    await expect.poll(() => server.wishes[0]?.opinions).toEqual([opinion(WishOpinionLevel.LOVE_IT)]);
    await expect.poll(() => document.activeElement).toBe(openButton('Kayak'));
  });

  it('are only asked for on the wishes the group has not decided on', async () => {
    renderTrips(
      serverWithWishes(
        kayak({ status: WishStatus.SELECTED }),
        wish('w1', 'Voile', { status: WishStatus.TO_WORK_ON }),
        wish('w2', 'Phare', { status: WishStatus.REJECTED }),
      ),
      <WishesTab tripId={TRIP_ID} />,
    );
    await screen.findByRole('listitem', { name: 'Voile' });
    await showRejectedWishes();

    expect(opinionButtons('Voile')).toHaveLength(5);
    expect(opinionButtons('Kayak')).toEqual([]);
    expect(opinionButtons('Phare')).toEqual([]);
  });

  it('says that an opinion given in one click could not be sent', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await press('Kayak', 'J’adore');

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(opinionButtons('Kayak')).toHaveLength(5);
    await press('Kayak', 'J’adore');
    await expect.poll(() => screen.queryByText(/Le serveur ne répond pas/)).toBeNull();
  });

  it('asks a question that depends on the opinion, and keeps the comment from one to the other', async () => {
    const server = serverWithWishes(kayak({ opinions: [opinion(WishOpinionLevel.LOVE_IT, '', 'Le calme')] }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    const dialog = await judge('Kayak', 'Pas pour moi');
    const comment = within(dialog).getByRole<HTMLInputElement>('textbox', { name: /Qu’est-ce qui vous gêne/ });
    expect(comment.value).toBe('Le calme');
    expect(within(dialog).getByText(/Tout le groupe lira ce commentaire/)).toBeTruthy();
    await userEvent.clear(comment);
    await userEvent.type(comment, 'J’ai le mal de mer');
    await save(dialog);

    await expect.poll(() => server.wishes[0]?.opinions[0]?.comment).toBe('J’ai le mal de mer');
  });

  it('asks for the condition of a "yes, but", and gives no opinion without it', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    await press('Kayak', 'Oui, mais…');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('textbox', { name: /À quelle condition/ })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    await expect.poll(() => screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(server.clients.wishBoard.giveWishOpinion).not.toHaveBeenCalled();
    expect(opinionButtons('Kayak')).toHaveLength(5);
  });

  it('refuses a condition that is not said, then counts it among the concerns of the wish', async () => {
    renderTrips(serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON })), <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    await press('Kayak', 'Oui, mais…');
    const dialog = await screen.findByRole('dialog');
    await save(dialog);
    expect(await within(dialog).findByText('Dites à quelle condition.')).toBeTruthy();

    await userEvent.type(within(dialog).getByRole('textbox', { name: /À quelle condition/ }), 'Pas le matin{Enter}');

    expect(await within(cardOf('Kayak')).findByRole('button', { name: said('1 réserve') })).toBeTruthy();
  });

  it('asks to choose an opinion first', async () => {
    renderTrips(serverWithWishes(kayak()), <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', 'Donner mon avis');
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
      <WishesTab tripId={TRIP_ID} />,
    );

    await screen.findByRole('listitem', { name: 'Kayak' });
    await press('Kayak', 'Indispensable');
    const dialog = await screen.findByRole('dialog');

    expect(await within(dialog).findByText(/déjà trois envies indispensables/)).toBeTruthy();
    expect(
      within(dialog)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Phare', 'Voile', 'Marché']);

    // Another opinion clears the refusal.
    await userEvent.click(within(dialog).getByRole('radio', { name: 'J’adore' }));
    await save(dialog);
    expect(await within(cardOf('Kayak')).findByRole('button', { name: AGREEMENT })).toBeTruthy();
  });

  it('names who cannot do without a wish before rejecting it, and leaves it there on "Annuler"', async () => {
    const server = serverWithWishes(
      kayak({ status: WishStatus.TO_WORK_ON, opinions: [opinion(WishOpinionLevel.MUST_HAVE, 'Member B')] }),
    );
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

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
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    drag('Kayak', 'Refusées');
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Member B')).toBeTruthy();
    expect(server.clients.wishBoard.changeWishStatus).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Refuser l’envie' }));

    await showRejectedWishes('1 envie refusée');
    expect(shownIn('Refusées')).toEqual(['Kayak']);
  });

  it('asks the same when the wish became a must-have since the board was read', async () => {
    const server = serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await screen.findByRole('listitem', { name: 'Kayak' });

    server.wishes[0]?.opinions.push(opinion(WishOpinionLevel.MUST_HAVE, 'Member B'));
    await choose('Kayak', /Mettre dans .*Refusée/);

    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText('Member B')).toBeTruthy();
    expect(server.wishes[0]?.status).toBe(WishStatus.TO_WORK_ON);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Refuser l’envie' }));
    await showRejectedWishes('1 envie refusée');
    expect(shownIn('Refusées')).toEqual(['Kayak']);
  });

  it('does not reject a wish when it cannot say for whom it is a must-have', async () => {
    const server = serverWithWishes(kayak({ status: WishStatus.TO_WORK_ON }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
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
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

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
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await choose('Kayak', /Mettre dans .*Refusée/);
    const dialog = await screen.findByRole('alertdialog');
    Object.assign(server.wishes[0] ?? {}, { status: WishStatus.SELECTED });
    const confirm = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Refuser l’envie' });
    await userEvent.click(confirm);

    expect(await within(dialog).findByText(/ne peut plus aller dans cette colonne/)).toBeTruthy();
    expect(confirm.disabled).toBe(true);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    await expect.poll(() => shownIn('Retenues')).toEqual(['Kayak']);
  });

  it('stays open while the opinion is sent, to say why it fails', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    const fail = holdNextAnswer(server.clients.wishBoard.giveWishOpinion);

    const dialog = await judge('Kayak', 'J’adore');
    await save(dialog);
    await userEvent.keyboard('{Escape}');
    fail();

    expect(await within(dialog).findByText(/Le serveur ne répond pas/)).toBeTruthy();
  });

  it('says that a move failed even when a wish was noted meanwhile', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    const fail = holdNextAnswer(server.clients.wishBoard.changeWishStatus);

    await choose('Kayak', /Mettre dans .*À travailler/);
    await userEvent.type(screen.getByRole('textbox', { name: 'Nouvelle envie' }), 'Voile{Enter}');
    await screen.findByRole('listitem', { name: 'Voile' });
    fail();

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
  });

  it('keeps the opinion being given when the server does not answer', async () => {
    const server = serverWithWishes(kayak());
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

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
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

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
    await userEvent.click(screen.getByRole('button', { name: 'Noter' }));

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
