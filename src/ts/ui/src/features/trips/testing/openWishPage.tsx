// Opens the page of a wish, and what the tests do there.
import { screen, within, type BoundFunctions, type queries } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { fakeTripsServer, type FakeTripsServer } from './fakeTripsServer';
import { storedWish, type StoredWish } from './fakeWishes';
import { renderTrips } from './renderTrips';
import { said } from './said';
import { showRejectedWishes } from './showRejectedWishes';
import { WishesTab } from './WishesTab';

const TRIP_ID = 't1';

export type Scope = BoundFunctions<typeof queries>;

/** A trip with one wish, « Kayak », and others if the test needs them. */
export function serverWithKayak(values: Partial<StoredWish> = {}, ...others: readonly StoredWish[]) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak = storedWish('w-kayak', TRIP_ID, 'Kayak', values);
  server.wishes.push(kayak, ...others);
  return { server, kayak };
}

export async function openWishPage(server: FakeTripsServer, { isRejected = false } = {}): Promise<Scope> {
  renderTrips(server, <WishesTab tripId={TRIP_ID} />);
  if (isRejected) {
    await showRejectedWishes();
  }
  await userEvent.click(await screen.findByRole('button', { name: 'Kayak' }));
  return wishPage();
}

export function wishPage(): Scope {
  return within(screen.getByRole('article', { name: said(/^Envie «/), hidden: true }));
}

export async function press(where: Scope, name: string | RegExp) {
  await userEvent.click(where.getByRole('button', { name: said(name), hidden: true }));
}

export async function savePage(page: Scope) {
  await press(page, 'Enregistrer');
  await page.findByText(/^Enregistré :/);
}

/** Another window comes back in front: the board is read again. */
export function readBoardAgain() {
  window.dispatchEvent(new Event('visibilitychange'));
}
