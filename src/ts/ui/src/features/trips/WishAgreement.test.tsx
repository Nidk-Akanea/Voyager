// @vitest-environment jsdom
// The agreement of the group: on the wishes, before a move, and its threshold on the trip.
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, WishKind, WishOpinionLevel, WishStatus } from '@voyager/grpc-client';

import { question } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { opinion, storedWish, type StoredWish } from './testing/fakeWishes';
import { closeTripPanel, openTripSettings } from './testing/openTripPanel';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { WishesTab } from './testing/WishesTab';
import { TripDetails } from './TripDetails';

const TRIP_ID = 't1';
/** The button of a wish that is ready. */
const READY = { name: 'Retenir', hidden: true };
const SELECT = 'Retenir l’envie';
const REJECT = 'Refuser l’envie';

const agreeing = (...members: string[]) => members.map((member) => opinion(WishOpinionLevel.LOVE_IT, member));
const THREE_AGREE = agreeing('Member B', 'Member C', 'Member D');

/** A trip of a group of five members, who work on one wish: the kayak. */
function serverWithKayak(values: Partial<StoredWish> = {}): { server: FakeTripsServer; kayak: StoredWish } {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak = storedWish('w-kayak', TRIP_ID, 'Kayak', {
    kind: WishKind.ACTIVITY,
    status: WishStatus.TO_WORK_ON,
    ...values,
  });
  server.wishes.push(kayak);
  return { server, kayak };
}

async function card() {
  return within(await screen.findByRole('listitem', { name: 'Kayak' }));
}

async function moveTo(column: string) {
  await userEvent.click((await card()).getByRole('button', { name: 'Plus' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: said(`Mettre dans « ${column} »`) }));
}

async function confirmation() {
  return within(await screen.findByRole('alertdialog'));
}

describe('the agreement on a wish', () => {
  it('says who agrees and who does not yet, once the user gave their opinion, and opens the wish', async () => {
    const { server } = serverWithKayak({
      opinions: [...agreeing('', 'Member C'), opinion(WishOpinionLevel.NOT_FOR_ME, 'Member B')],
    });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    const members = (await card()).getByRole('button', {
      name: said('D’accord : 2 membres sur 5'),
      description: said(
        'D’accord : Vous et Member C Pas encore d’accord : Member B, Un membre du groupe et Un membre du groupe',
      ),
    });
    // Only an outline for those who do not agree yet.
    const isFull = [...members.querySelectorAll('.fui-Avatar')].map(
      ({ firstElementChild }) =>
        firstElementChild !== null && getComputedStyle(firstElementChild).backgroundColor.startsWith('var('),
    );
    expect(isFull).toEqual([true, true, false, false, false]);

    await userEvent.click(members);
    expect(within(screen.getByRole('article')).getByText(said('D’accord : 2 membres sur 5'))).toBeTruthy();
  });

  it('shows five members, and counts the others', async () => {
    const { server } = serverWithKayak({ opinions: agreeing('') });
    server.memberCount = 9;
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    const members = (await card()).getByRole('button', { name: said('D’accord : 1 membre sur 9') });
    expect(members.querySelectorAll('.fui-Avatar')).toHaveLength(5);
    expect(members.textContent).toMatch(/\+4$/);
  });

  it('selects a ready wish from its card', async () => {
    const { server, kayak } = serverWithKayak({ opinions: THREE_AGREE });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await userEvent.click((await card()).getByRole('button', READY));

    await expect.poll(() => kayak.status).toBe(WishStatus.SELECTED);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('does not say that a wish is ready when it lacks one member', async () => {
    const { server } = serverWithKayak({ opinions: agreeing('Member B') });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    expect((await card()).queryByRole('button', READY)).toBeNull();
  });

  it('selects a ready wish at once', async () => {
    const { server, kayak } = serverWithKayak({ opinions: THREE_AGREE });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await moveTo('Retenue');

    await expect.poll(() => kayak.status).toBe(WishStatus.SELECTED);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('says all that a wish lacks before selecting it, and leaves it there on "Annuler"', async () => {
    const { server, kayak } = serverWithKayak({
      kind: WishKind.UNSPECIFIED,
      opinions: [opinion(WishOpinionLevel.YES_BUT, 'Member B', 'Pas le matin')],
      questions: [question('q1', 'Est-ce ouvert en août ?')],
    });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await moveTo('Retenue');

    const dialog = await confirmation();
    expect(dialog.getByText(said('D’accord : 0 membre sur 5, alors qu’il en faut 60 %.'))).toBeTruthy();
    expect(dialog.getByText(/son type manque/)).toBeTruthy();
    expect(dialog.getByText(said('2 réserves'))).toBeTruthy();
    expect(dialog.getByText(said('Condition (Member B) : Pas le matin'))).toBeTruthy();
    await userEvent.click(dialog.getByRole('button', { name: 'Annuler' }));
    expect(kayak.status).toBe(WishStatus.TO_WORK_ON);
    expect(server.clients.wishBoard.changeWishStatus).not.toHaveBeenCalled();
  });

  it('says only what is missing, and selects the wish once confirmed', async () => {
    const { server, kayak } = serverWithKayak({ opinions: agreeing('Member B', 'Member C') });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await moveTo('Retenue');

    const dialog = await confirmation();
    expect(dialog.getByText(said(/^D’accord : 2 membres sur 5/))).toBeTruthy();
    expect(dialog.queryByText(/son type manque/)).toBeNull();
    expect(dialog.queryByText(/réserve/)).toBeNull();
    await userEvent.click(dialog.getByRole('button', { name: SELECT }));
    await expect.poll(() => kayak.status).toBe(WishStatus.SELECTED);
  });

  it('asks when the wish is no longer ready since the board was read, and says why', async () => {
    const { server, kayak } = serverWithKayak({ opinions: THREE_AGREE });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await card();

    kayak.opinions = agreeing('Member B', 'Member C');
    await moveTo('Retenue');

    const dialog = await confirmation();
    expect(await dialog.findByText(said(/^D’accord : 2 membres sur 5/))).toBeTruthy();
    expect(kayak.status).toBe(WishStatus.TO_WORK_ON);
    await userEvent.click(dialog.getByRole('button', { name: SELECT }));
    await expect.poll(() => kayak.status).toBe(WishStatus.SELECTED);
  });

  it('does not select a wish when it cannot say what it lacks', async () => {
    const { server, kayak } = serverWithKayak({ opinions: THREE_AGREE });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await card();

    kayak.opinions = [];
    vi.mocked(server.clients.wishBoard.getWishBoard).mockRejectedValue(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );
    await moveTo('Retenue');

    const dialog = await confirmation();
    expect(await dialog.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect(dialog.getByRole<HTMLButtonElement>('button', { name: SELECT }).disabled).toBe(true);
    expect(dialog.queryByText(/ne lui manque plus rien/)).toBeNull();
  });

  it('says that a wish became ready while the dialog was open', async () => {
    const { server, kayak } = serverWithKayak({ opinions: agreeing('Member B', 'Member C') });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await moveTo('Retenue');
    const dialog = await confirmation();

    kayak.opinions = THREE_AGREE;
    // Coming back to the window reads the board again.
    window.dispatchEvent(new Event('visibilitychange'));

    expect(await dialog.findByText(/ne lui manque plus rien/)).toBeTruthy();
    expect(dialog.queryByText(/pas encore prête/)).toBeNull();
  });

  it('says only that a wish can no longer be selected when another member rejected it meanwhile', async () => {
    const { server, kayak } = serverWithKayak({ opinions: agreeing('Member B', 'Member C') });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await moveTo('Retenue');
    const dialog = await confirmation();

    Object.assign(kayak, { opinions: THREE_AGREE, status: WishStatus.REJECTED });
    await userEvent.click(dialog.getByRole('button', { name: SELECT }));

    expect(await dialog.findByText(/ne peut plus aller dans cette colonne/)).toBeTruthy();
    await expect.poll(() => dialog.queryByText(/pas encore prête/)).toBeNull();
    expect(dialog.queryByText(/dès maintenant/)).toBeNull();
  });

  it('says how many members agree before rejecting a wish the group wants', async () => {
    const { server, kayak } = serverWithKayak({ opinions: THREE_AGREE });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await moveTo('Refusée');

    const dialog = await confirmation();
    expect(dialog.getByText(said('D’accord : 3 membres sur 5. C’est assez pour retenir cette envie.'))).toBeTruthy();
    expect(dialog.queryByText(/indispensable/)).toBeNull();
    await userEvent.click(dialog.getByRole('button', { name: REJECT }));
    await expect.poll(() => kayak.status).toBe(WishStatus.REJECTED);
  });

  it('asks before a rejection when enough members agree since the board was read', async () => {
    const { server, kayak } = serverWithKayak();
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);
    await card();

    kayak.opinions = THREE_AGREE;
    await moveTo('Refusée');

    expect(await (await confirmation()).findByText(said(/^D’accord : 3 membres sur 5/))).toBeTruthy();
    expect(kayak.status).toBe(WishStatus.TO_WORK_ON);
  });

  it('rejects at once a wish that one member does not want and few agree with', async () => {
    const { server, kayak } = serverWithKayak({
      opinions: [opinion(WishOpinionLevel.NOT_FOR_ME), ...agreeing('Member B')],
    });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await moveTo('Refusée');

    await expect.poll(() => kayak.status).toBe(WishStatus.REJECTED);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('the threshold of a trip', () => {
  // In the settings, which stay open from one call to the next, or were closed meanwhile.
  async function thresholdField() {
    if (screen.queryByRole('dialog', { hidden: true }) === null) {
      await openTripSettings({ isReopened: true });
    }
    return screen.findByRole<HTMLInputElement>('spinbutton', { name: 'Seuil d’accord sur les envies', hidden: true });
  }

  async function changeTo(threshold: string) {
    await userEvent.clear(await thresholdField());
    await userEvent.type(await thresholdField(), threshold);
    await userEvent.click(screen.getByRole('button', { name: 'Changer le seuil', hidden: true }));
  }

  it('changes for the trip, and the wishes follow', async () => {
    const { server } = serverWithKayak({ opinions: THREE_AGREE });
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);
    expect((await thresholdField()).value).toBe('60');
    await closeTripPanel();
    expect((await card()).getByRole('button', READY)).toBeTruthy();

    await changeTo('80');

    await expect.poll(() => server.trips[0]?.agreementThreshold).toBe(80);
    await closeTripPanel();
    await expect.poll(async () => (await card()).queryByRole('button', READY)).toBeNull();
    expect((await thresholdField()).value).toBe('80');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Changer le seuil', hidden: true }).disabled).toBe(
      true,
    );
  });

  it('stays as typed when the server does not answer', async () => {
    const { server } = serverWithKayak();
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);
    await thresholdField();
    vi.mocked(server.clients.trips.changeAgreementThreshold).mockRejectedValueOnce(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );

    await changeTo('80');

    expect(await screen.findByText(/Le serveur ne répond pas/)).toBeTruthy();
    expect((await thresholdField()).value).toBe('80');
  });

  it('keeps what is typed while a change is being sent', async () => {
    const { server } = serverWithKayak();
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);
    await thresholdField();
    const call = vi.mocked(server.clients.trips.changeAgreementThreshold);
    const send = call.getMockImplementation();
    let release: () => void = () => undefined;
    call.mockImplementationOnce(async (...request) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      if (send === undefined) {
        throw new Error('The fake server answers this call.');
      }
      return send(...request);
    });

    await changeTo('80');
    await userEvent.clear(await thresholdField());
    await userEvent.type(await thresholdField(), '75');
    release();

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Changer le seuil', hidden: true });
    await expect.poll(() => button.disabled).toBe(false);
    expect(server.trips[0]?.agreementThreshold).toBe(80);
    expect((await thresholdField()).value).toBe('75');
  });

  it.each(['0', '101', '12.5', '99999999999'])('is refused at %s, which stays to be corrected', async (threshold) => {
    const { server } = serverWithKayak();
    renderTrips(server, <TripDetails isShown tripId={TRIP_ID} onClose={() => undefined} />);

    await changeTo(threshold);

    expect(await screen.findByText('Le seuil d’accord est un nombre entier, de 1 à 100.')).toBeTruthy();
    expect((await thresholdField()).value).toBe(threshold);
    expect(server.trips[0]?.agreementThreshold).toBeUndefined();
  });
});
