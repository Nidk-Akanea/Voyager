// Opens and closes the panels of the trip page, as the user does. Once a panel has closed, jsdom keeps the page hidden from
// screen readers, hence `hidden`; a browser does not.
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

/** `isReopened`: right after the panel closed, when jsdom may keep it hidden too. */
export async function openTripSettings({ isReopened = false } = {}): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: 'Réglages', hidden: true }));
  await screen.findByRole('heading', { name: 'Réglages du voyage', hidden: isReopened });
}

export async function openTripTravelers(): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: /voyageurs?$/, hidden: true }));
  await screen.findByRole('heading', { name: 'Voyageurs du voyage' });
}

export async function closeTripPanel(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Fermer', hidden: true }));
}
