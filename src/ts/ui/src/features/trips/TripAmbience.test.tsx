// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Backdrop, Code } from '@voyager/grpc-client';

import { SetAmbienceContext, type Ambience } from '../../app/ambience/ambienceContext';
import { fakeTripsServer, refusal, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { openTripSettings } from './testing/openTripPanel';
import { renderTrips } from './testing/renderTrips';
import { TripsPage } from './TripsPage';

const SEA = { backdrop: Backdrop.SEA, presence: 60 };

function serverWithTrip(): FakeTripsServer {
  const server = fakeTripsServer();
  const profile = withProfile(server);
  server.trips.push({
    id: '0190a0a0-0000-7000-8000-0000000000d1',
    name: 'Bretagne',
    createdByMe: true,
    travelerIds: [profile.id],
  });
  return server;
}

/** Opens the trip; `shown` gives the ambience the window has now. */
async function openTrip(server: FakeTripsServer, isShown = true) {
  const setAmbience = vi.fn<(ambience: Ambience | undefined) => void>();
  const page = (shown: boolean) => (
    <SetAmbienceContext.Provider value={setAmbience}>
      <TripsPage isShown={shown} />
    </SetAmbienceContext.Provider>
  );
  renderTrips(server, page(isShown));
  await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir' }));
  await screen.findByRole('heading', { level: 1, name: 'Bretagne' });
  return { shown: () => setAmbience.mock.lastCall?.[0] };
}

async function openAmbience() {
  await openTripSettings();
  const form = within(screen.getByRole('form', { name: 'Ambiance', hidden: true }));
  return {
    choose: (name: string) => userEvent.click(form.getByRole('radio', { name, hidden: true })),
    isChosen: (name: string) => form.getByRole<HTMLInputElement>('radio', { name, hidden: true }).checked,
    setPresence: (presence: number) => {
      fireEvent.change(form.getByRole('slider', { hidden: true }), { target: { value: String(presence) } });
    },
    click: (name: string) => userEvent.click(form.getByRole('button', { name, hidden: true })),
    form,
  };
}

describe('the ambience of a trip', () => {
  it('starts with the sea, and is that of the window while the trip is open', async () => {
    const { shown } = await openTrip(serverWithTrip());
    expect(shown()).toEqual(SEA);

    await userEvent.click(screen.getByRole('button', { name: 'Retour aux voyages' }));
    expect(shown()).toBeUndefined();
  });

  it('leaves the window alone behind another tab', async () => {
    const { shown } = await openTrip(serverWithTrip(), false);

    expect(shown()).toBeUndefined();
  });

  it('shows a choice at once, and gives it to the group once it is saved', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();

    await ambience.choose('Montagne');
    ambience.setPresence(80);
    expect(shown()).toEqual({ backdrop: Backdrop.MOUNTAIN, presence: 80 });
    expect(server.trips[0]?.ambience).toBeUndefined();

    await ambience.click('Enregistrer');
    expect(server.trips[0]?.ambience).toMatchObject({ backdrop: Backdrop.MOUNTAIN, presence: 80 });
    expect(shown()).toEqual({ backdrop: Backdrop.MOUNTAIN, presence: 80 });
    expect(ambience.isChosen('Montagne')).toBe(true);
  });

  it('goes back to what is saved with "Annuler"', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();

    await ambience.choose('Montagne');
    await ambience.click('Annuler');

    expect(shown()).toEqual(SEA);
    expect(ambience.isChosen('Mer')).toBe(true);
    expect(server.trips[0]?.ambience).toBeUndefined();
  });

  it('chooses nothing by going back to what is saved, and then follows another member', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.choose('Montagne');
    await ambience.choose('Mer');

    const [trip] = server.trips;
    if (trip !== undefined) {
      trip.ambience = { backdrop: Backdrop.CITY, presence: 40 };
    }
    // Another change in the settings reads the trip again.
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom du voyage', hidden: true }), ' 2027');
    await userEvent.click(screen.getByRole('button', { name: 'Renommer', hidden: true }));

    await expect.poll(shown).toEqual({ backdrop: Backdrop.CITY, presence: 40 });
    expect(ambience.isChosen('Ville')).toBe(true);
  });

  it('asks before the settings close with a choice that is not saved, then gives it up', async () => {
    const { shown } = await openTrip(serverWithTrip());
    const ambience = await openAmbience();
    await ambience.choose('Montagne');

    await userEvent.click(screen.getByRole('button', { name: 'Fermer', hidden: true }));
    expect(shown()).toEqual({ backdrop: Backdrop.MOUNTAIN, presence: 60 });

    await userEvent.click(screen.getByRole('button', { name: /sans envoyer/i, hidden: true }));
    expect(shown()).toEqual(SEA);
  });

  it('keeps the choice on screen when the server refuses it', async () => {
    const server = serverWithTrip();
    const { shown } = await openTrip(server);
    const ambience = await openAmbience();
    await ambience.choose('Montagne');
    server.nextFailure = refusal(Code.InvalidArgument, 'BACKDROP_MALFORMED');

    await ambience.click('Enregistrer');

    expect(await ambience.form.findByText(/Le serveur ne connaît pas cette image/)).toBeTruthy();
    expect(shown()).toEqual({ backdrop: Backdrop.MOUNTAIN, presence: 60 });
  });
});
