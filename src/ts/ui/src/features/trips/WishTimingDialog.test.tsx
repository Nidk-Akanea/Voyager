// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  Code,
  ConnectError,
  WishDurationKind,
  WishDurationSchema,
  WishKind,
  WishPeriodSchema,
  WishSeason,
  WishStatus,
} from '@voyager/grpc-client';

import type { Locale } from '../../i18n/localization';
import { fakeTripsServer, type FakeTripsServer } from './testing/fakeTripsServer';
import { storedWish, type StoredWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { TripWishes } from './TripWishes';

vi.mock('../maps/MapCanvas', async () => ({
  MapCanvas: (await import('../maps/testing/FakeMapCanvas')).FakeMapCanvas,
}));

const TRIP_ID = 't1';
const JULY = create(WishPeriodSchema, { part: { case: 'month', value: 7 } });
const SUMMER_2027 = create(WishPeriodSchema, { year: 2027, part: { case: 'season', value: WishSeason.SUMMER } });
const TEN_DAYS = create(WishDurationSchema, { kind: WishDurationKind.DAYS, days: 10 });
const WEEKEND = create(WishDurationSchema, { kind: WishDurationKind.WEEKEND });

/** A trip with one wish, « Cet été ». */
function serverWithSummer(values: Partial<StoredWish> = {}) {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const summer = storedWish('w-summer', TRIP_ID, 'Cet été', { kind: WishKind.TIME, ...values });
  server.wishes.push(summer);
  return { server, summer };
}

async function card() {
  return within(await screen.findByRole('listitem', { name: 'Cet été' }));
}

type Scope = Awaited<ReturnType<typeof card>>;

async function press(where: Pick<Scope, 'getByRole'>, name: string) {
  await userEvent.click(where.getByRole('button', { name }));
}

const year = (dialog: Scope) => dialog.getByRole<HTMLInputElement>('textbox', { name: 'Année' });
const days = (dialog: Scope) => dialog.getByRole<HTMLInputElement>('textbox', { name: /Nombre de jours/ });

async function openTiming(server: FakeTripsServer) {
  renderTrips(server, <TripWishes tripId={TRIP_ID} />);
  await userEvent.click((await card()).getByRole('button', { name: /la durée|une durée/ }));
  const dialog = within(await screen.findByRole('dialog', { name: said('Période et durée de « Cet été »') }));
  // jsdom lays out nothing: Fluent UI finds nothing to focus in the dialog, and hides it after a while.
  await userEvent.click(year(dialog));
  return dialog;
}

const choose = (dialog: Scope, field: string, option: string) =>
  userEvent.selectOptions(dialog.getByRole('combobox', { name: field }), option);

describe('WishTimingDialog', () => {
  it('is offered to a time only', async () => {
    const { server, summer } = serverWithSummer({ kind: WishKind.THEME });
    const { unmount } = renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    expect((await card()).queryByRole('button', { name: /durée/ })).toBeNull();
    unmount();

    summer.kind = WishKind.TIME;
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    expect((await card()).getByRole('button', { name: 'Donner une période ou une durée' })).toBeTruthy();
  });

  it.each([WishStatus.NEW, WishStatus.TO_WORK_ON, WishStatus.SELECTED, WishStatus.REJECTED])(
    'gives a season with its year and a number of days, shown on the card, whatever the status (%i)',
    async (status) => {
      const { server, summer } = serverWithSummer({ status });
      const dialog = await openTiming(server);
      expect(dialog.getByText(/tout le groupe les verra/)).toBeTruthy();
      await choose(dialog, 'Saison ou mois', 'été');
      await userEvent.type(year(dialog), '2027');
      expect(dialog.queryByRole('textbox', { name: /Nombre de jours/ })).toBeNull();
      await choose(dialog, 'Durée', 'un nombre de jours');
      await userEvent.type(days(dialog), '10');
      await press(dialog, 'Enregistrer');

      const shown = await card();
      expect(await shown.findByText(said('Période : été 2027'))).toBeTruthy();
      expect(shown.getByText(said('Durée : 10 jours'))).toBeTruthy();
      expect(shown.getByText('Cet été')).toBeTruthy();
      expect(shown.getByRole('button', { name: 'Changer la période ou la durée' })).toBeTruthy();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(summer.period).toEqual(SUMMER_2027);
      expect(summer.duration).toEqual(TEN_DAYS);
    },
  );

  it('changes them for a month without a year and no duration', async () => {
    const { server, summer } = serverWithSummer({ period: SUMMER_2027, duration: TEN_DAYS });
    const dialog = await openTiming(server);
    expect(year(dialog).value).toBe('2027');
    expect(days(dialog).value).toBe('10');

    await choose(dialog, 'Saison ou mois', 'juillet');
    await userEvent.clear(year(dialog));
    await choose(dialog, 'Durée', 'Aucune');
    await press(dialog, 'Enregistrer');

    const shown = await card();
    expect(await shown.findByText(said('Période : juillet'))).toBeTruthy();
    expect(shown.queryByText(/Durée/)).toBeNull();
    expect(summer.period).toEqual(JULY);
    expect(summer.duration).toBeUndefined();
  });

  it('removes them when everything is left empty', async () => {
    const { server, summer } = serverWithSummer({ period: create(WishPeriodSchema, { year: 2027 }) });
    const dialog = await openTiming(server);
    await userEvent.clear(year(dialog));
    await press(dialog, 'Enregistrer');

    expect(await (await card()).findByRole('button', { name: 'Donner une période ou une durée' })).toBeTruthy();
    expect(summer.period).toBeUndefined();
  });

  it.each<[Locale, Partial<StoredWish>, string]>([
    ['fr', { period: create(WishPeriodSchema, { year: 2027 }) }, 'Période : 2027'],
    [
      'en',
      { period: create(WishPeriodSchema, { year: 2027, part: { case: 'month', value: 12 } }) },
      'Period: December 2027',
    ],
    ['fr', { duration: WEEKEND }, 'Durée : un week-end'],
    [
      'fr',
      { duration: create(WishDurationSchema, { kind: WishDurationKind.MIDWEEK }) },
      'Durée : un milieu de semaine',
    ],
    ['en', { duration: create(WishDurationSchema, { kind: WishDurationKind.WEEK }) }, 'Duration: a week'],
    ['fr', { duration: create(WishDurationSchema, { kind: WishDurationKind.DAYS, days: 1 }) }, 'Durée : 1 jour'],
  ])('is written on the card in the language of the user (%s, %#)', async (locale, values, expected) => {
    const { server } = serverWithSummer(values);
    renderTrips(server, <TripWishes tripId={TRIP_ID} />, locale);
    expect((await card()).getByText(said(expected))).toBeTruthy();
  });

  it('says why a year or a number of days is refused, and keeps what was typed', async () => {
    const { server, summer } = serverWithSummer();
    const dialog = await openTiming(server);
    await userEvent.type(year(dialog), 'bientôt');
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(/L’année est un nombre entier, de 2000 à 2100/)).toBeTruthy();
    expect(year(dialog).value).toBe('bientôt');

    await userEvent.clear(year(dialog));
    await choose(dialog, 'Durée', 'un nombre de jours');
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(/de 1 à 365\.$/, { selector: '[class*="MessageBar"] *' })).toBeTruthy();
    await userEvent.type(days(dialog), '400');
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(/Le nombre de jours est un nombre entier/)).toBeTruthy();
    expect(days(dialog).value).toBe('400');
    expect(summer.duration).toBeUndefined();
  });

  it('says that another member changed the type, and that the server does not answer', async () => {
    const { server, summer } = serverWithSummer();
    const dialog = await openTiming(server);
    await userEvent.type(year(dialog), '2027');
    server.nextFailure = new ConnectError('Unavailable.', Code.Unavailable);
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(/serveur/)).toBeTruthy();
    expect(year(dialog).value).toBe('2027');

    summer.kind = WishKind.THEME;
    await press(dialog, 'Enregistrer');
    expect(await dialog.findByText(/un autre membre a peut-être changé le type/)).toBeTruthy();
    expect(year(dialog).value).toBe('2027');
  });

  it('keeps the duration another member gives while the period is chosen', async () => {
    const { server, summer } = serverWithSummer();
    const dialog = await openTiming(server);
    await choose(dialog, 'Saison ou mois', 'juillet');

    summer.duration = TEN_DAYS;
    // The board is read again when the user comes back to the window.
    window.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => {
      expect(days(dialog).value).toBe('10');
    });
    await press(dialog, 'Enregistrer');

    expect(await (await card()).findByText(said('Période : juillet'))).toBeTruthy();
    expect(summer.period).toEqual(JULY);
    expect(summer.duration).toEqual(TEN_DAYS);
  });

  it('changes nothing when cancelled', async () => {
    const { server, summer } = serverWithSummer({ period: JULY });
    const dialog = await openTiming(server);
    await userEvent.type(year(dialog), '2027');
    await press(dialog, 'Annuler');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(summer.period).toEqual(JULY);
  });

  it('warns, before saving, that a new type removes them, and before deleting the wish', async () => {
    const { server, summer } = serverWithSummer({ duration: WEEKEND });
    renderTrips(server, <TripWishes tripId={TRIP_ID} />);
    await press(await card(), 'Plus');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Supprimer' }));
    expect(await screen.findByText(/Sa période et sa durée seront supprimées/)).toBeTruthy();
    await press(within(screen.getByRole('alertdialog')), 'Annuler');

    await press(await card(), 'Modifier');
    const form = within(screen.getByRole('form', { name: said('Modifier « Cet été »') }));
    const warning = /les siennes seront retirées/;
    expect(form.queryByText(warning)).toBeNull();
    await userEvent.selectOptions(form.getByRole('combobox'), 'Thème');
    expect(form.getByText(warning)).toBeTruthy();
    await press(form, 'Enregistrer');
    await waitFor(() => {
      expect(summer.duration).toBeUndefined();
    });
  });
});
