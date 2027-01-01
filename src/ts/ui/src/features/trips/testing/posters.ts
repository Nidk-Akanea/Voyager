// Finds and opens the posters of the trips on the home, as the user does.
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

/** The button that is the whole poster of a trip. */
export async function findPoster(name: string): Promise<HTMLElement> {
  return within(await screen.findByRole('listitem', { name })).getByRole('button');
}

/** Opens a trip from its poster; gives the title of its page. */
export async function openTrip(name: string): Promise<HTMLElement> {
  await userEvent.click(await findPoster(name));
  return screen.findByRole('heading', { level: 1, name });
}
