// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { CalendarDateSchema, Code } from '@voyager/grpc-client';

import { MAXIMUM_AVATAR_BYTES } from './api';
import { fakeTripsServer, refusal, withProfile, type FakeTripsServer } from './testing/fakeTripsServer';
import { renderTrips } from './testing/renderTrips';
import { TravelersPage } from './TravelersPage';

// The 8 bytes that start every PNG file: enough for the fake server, which does not read images.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function serverWithTravelers(): FakeTripsServer {
  const server = fakeTripsServer();
  withProfile(server);
  server.travelers.push({
    id: '0190a0a0-0000-7000-8000-0000000000b1',
    isProfile: false,
    isMine: true,
    name: 'Traveler B',
    nickname: 'TB',
    birthDate: create(CalendarDateSchema, { year: 1990, month: 3, day: 15 }),
    description: 'Aime la mer',
    avatar: PNG,
  });
  return server;
}

function row(name: string): HTMLElement {
  return screen.getByRole('listitem', { name });
}

describe('TravelersPage', () => {
  it('shows each traveler in full, under their nickname, with the profile marked as the user', async () => {
    renderTrips(serverWithTravelers(), <TravelersPage />);

    const traveler = await screen.findByRole('listitem', { name: 'TB' });
    expect(within(traveler).getByText('Traveler B')).toBeTruthy();
    expect(within(traveler).getByText(/Né\(e\) le .*15 mars 1990/)).toBeTruthy();
    expect(within(traveler).getByText('Aime la mer')).toBeTruthy();
    expect(await within(traveler).findByRole('img')).toBeTruthy();
    expect(within(row('Traveler A')).getByText('Moi')).toBeTruthy();
  });

  it('never offers to delete the profile', async () => {
    renderTrips(serverWithTravelers(), <TravelersPage />);

    const profile = await screen.findByRole('listitem', { name: 'Traveler A' });
    expect(within(profile).queryByRole('button', { name: 'Supprimer' })).toBeNull();
    expect(within(row('TB')).getByRole('button', { name: 'Supprimer' })).toBeTruthy();
  });

  it('declares a traveler after saying that the group will see them', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Déclarer un voyageur' }));
    const dialog = await screen.findByRole('region', { name: 'Déclarer un voyageur' });
    expect(within(dialog).getByText(/Les membres du groupe verront en entier/)).toBeTruthy();
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Nom/ }), 'Child C');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('listitem', { name: 'Child C' })).toBeTruthy();
    expect(server.travelers.at(-1)).toMatchObject({ name: 'Child C', nickname: '', birthDate: undefined });
  });

  it('refuses an avatar over 2 MB without sending it', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Déclarer un voyageur' }));
    const dialog = await screen.findByRole('region', { name: 'Déclarer un voyageur' });
    const tooLarge = new File([new Uint8Array(MAXIMUM_AVATAR_BYTES + 1)], 'avatar.png', { type: 'image/png' });
    await userEvent.upload(within(dialog).getByLabelText(/Avatar/), tooLarge);

    expect(await within(dialog).findByText('L’avatar dépasse 2 Mo.')).toBeTruthy();
    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Enregistrer' }).disabled).toBe(true);
  });

  it('changes a traveler, and removes their avatar when asked', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    await userEvent.click(
      within(await screen.findByRole('listitem', { name: 'TB' })).getByRole('button', { name: 'Modifier' }),
    );
    const dialog = await screen.findByRole('region', { name: /^Modifier .*TB/ });
    const nickname = within(dialog).getByRole('textbox', { name: /Pseudo/ });
    await userEvent.clear(nickname);
    await userEvent.type(nickname, 'B');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Retirer l’avatar' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('listitem', { name: 'B' })).toBeTruthy();
    expect(server.travelers[1]).toMatchObject({ nickname: 'B', avatar: undefined, description: 'Aime la mer' });
  });

  it('sends the image chosen when "remove the avatar" is ticked, then unticked', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    await userEvent.click(
      within(await screen.findByRole('listitem', { name: 'TB' })).getByRole('button', { name: 'Modifier' }),
    );
    const form = await screen.findByRole('region', { name: /^Modifier .*TB/ });
    const image = new Uint8Array([...PNG, 1, 2, 3]);
    const file = new File([image], 'new.png', { type: 'image/png' });
    // jsdom's files cannot give their bytes; Chromium's can.
    Object.defineProperty(file, 'arrayBuffer', { value: () => Promise.resolve(image.slice().buffer) });
    await userEvent.upload(within(form).getByLabelText(/Avatar/), file);
    const remove = within(form).getByRole('checkbox', { name: 'Retirer l’avatar' });
    await userEvent.click(remove);
    await userEvent.click(remove);
    await userEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));

    await expect.poll(() => screen.queryByRole('region', { name: /^Modifier .*TB/ })).toBeNull();
    expect(server.travelers[1]?.avatar).toEqual(image);
  });

  it('sends nothing while the birth date cannot be read, which would erase the one known', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    await userEvent.click(
      within(await screen.findByRole('listitem', { name: 'TB' })).getByRole('button', { name: 'Modifier' }),
    );
    const form = await screen.findByRole('region', { name: /^Modifier .*TB/ });
    const birthDate = within(form).getByLabelText<HTMLInputElement>(/Date de naissance/);
    // What a browser gives for a date partly typed: an empty value, and an input it cannot read.
    Object.defineProperty(birthDate, 'validity', { value: { badInput: true } });
    fireEvent.change(birthDate, { target: { value: '' } });

    expect(within(form).getByText('La date de naissance est incomplète ou n’existe pas.')).toBeTruthy();
    expect(within(form).getByRole<HTMLButtonElement>('button', { name: 'Enregistrer' }).disabled).toBe(true);
    expect(server.travelers[1]?.birthDate).toMatchObject({ year: 1990 });
  });

  it('keeps the deletion closed while the trips of the traveler cannot be read, and lets the user cancel', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    const traveler = await screen.findByRole('listitem', { name: 'TB' });
    server.nextFailure = refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE');
    await userEvent.click(within(traveler).getByRole('button', { name: 'Supprimer' }));
    const dialog = await screen.findByRole('alertdialog');
    await within(dialog).findByText(/la demande n’a peut-être pas abouti/);

    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Supprimer' }).disabled).toBe(true);
    expect(within(dialog).getByRole('button', { name: 'Réessayer' })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(server.travelers).toHaveLength(2);
  });

  it('names the trips of a traveler before deleting them for good', async () => {
    const server = serverWithTravelers();
    server.trips.push(
      { id: 't1', name: 'Été en Bretagne', createdByMe: true, travelerIds: ['0190a0a0-0000-7000-8000-0000000000b1'] },
      { id: 't2', name: 'Hiver à Lyon', createdByMe: true, travelerIds: ['0190a0a0-0000-7000-8000-0000000000b1'] },
    );
    renderTrips(server, <TravelersPage />);

    await userEvent.click(
      within(await screen.findByRole('listitem', { name: 'TB' })).getByRole('button', { name: 'Supprimer' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/C’est définitif/)).toBeTruthy();
    expect(await within(dialog).findByText('Été en Bretagne')).toBeTruthy();
    expect(within(dialog).getByText('Hiver à Lyon')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await expect.poll(() => screen.queryByRole('listitem', { name: 'TB' })).toBeNull();
    expect(server.trips.map((trip) => trip.travelerIds)).toEqual([[], []]);
  });

  it('changes nothing when the deletion is cancelled', async () => {
    const server = serverWithTravelers();
    renderTrips(server, <TravelersPage />);

    await userEvent.click(
      within(await screen.findByRole('listitem', { name: 'TB' })).getByRole('button', { name: 'Supprimer' }),
    );
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(server.travelers).toHaveLength(2);
  });
});
