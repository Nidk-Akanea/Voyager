// Opens and closes the panels of the trip page, as the user does. Once a panel has closed, jsdom keeps the page hidden from
// screen readers, hence `hidden`; a browser does not.
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

export async function openTripSettings(): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: 'Réglages', hidden: true }));
  await screen.findByRole('heading', { name: 'Réglages du voyage', hidden: true });
}

export async function openTripTravelers(): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: /voyageurs?$/, hidden: true }));
  await screen.findByRole('heading', { name: 'Voyageurs du voyage', hidden: true });
}

export async function closeTripPanel(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Fermer', hidden: true }));
}
