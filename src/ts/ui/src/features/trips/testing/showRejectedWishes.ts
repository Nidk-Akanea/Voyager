// Shows the rejected wishes of the board, which are behind a button, as the user does.
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

export async function showRejectedWishes(name: string | RegExp = /refusées?$/): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name, hidden: true }));
}
