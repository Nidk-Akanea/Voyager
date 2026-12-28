// The period and the duration of a wish, as the user chooses them in the dialog and reads them on the board (spec
// docs/specs/projet-details-d-une-envie.md, "La période et la durée"). The server checks them.
import { create } from '@bufbuild/protobuf';

import {
  WishDurationKind,
  WishDurationSchema,
  WishPeriodSchema,
  WishSeason,
  type Wish,
  type WishDuration,
  type WishPeriod,
} from '@voyager/grpc-client';

import type { Locale } from '../../i18n/localization';

// What can be sent: a whole number, short enough for the int32 of the call. The server checks its range.
const WHOLE_NUMBER = /^\d{1,9}$/;

// Sent in place of anything else: the server refuses it, and its message asks for a whole number in the range.
const REFUSED_NUMBER = 0;

const SEASON_MESSAGES: ReadonlyMap<WishSeason, string> = new Map([
  [WishSeason.SPRING, 'wishes-season-spring'],
  [WishSeason.SUMMER, 'wishes-season-summer'],
  [WishSeason.AUTUMN, 'wishes-season-autumn'],
  [WishSeason.WINTER, 'wishes-season-winter'],
]);

const DURATION_MESSAGES: ReadonlyMap<WishDurationKind, string> = new Map([
  [WishDurationKind.WEEKEND, 'wishes-duration-weekend'],
  [WishDurationKind.MIDWEEK, 'wishes-duration-midweek'],
  [WishDurationKind.WEEK, 'wishes-duration-week'],
  [WishDurationKind.DAYS, 'wishes-duration-in-days'],
]);

export const SEASONS: readonly WishSeason[] = [...SEASON_MESSAGES.keys()];
export const MONTHS: readonly number[] = Array.from({ length: 12 }, (_, index) => index + 1);
export const DURATION_KINDS: readonly WishDurationKind[] = [...DURATION_MESSAGES.keys()];

/** The season or the month of a period; empty for the whole year. */
export type PeriodPart = '' | `season-${string}` | `month-${string}`;

/** What the fields of the dialog hold, as typed. */
export interface TimingDraft {
  readonly part: PeriodPart;
  readonly year: string;
  /** WishDurationKind.UNSPECIFIED for no duration. */
  readonly durationKind: WishDurationKind;
  readonly days: string;
}

export function seasonPart(season: WishSeason): PeriodPart {
  return `season-${String(season)}`;
}

export function monthPart(month: number): PeriodPart {
  return `month-${String(month)}`;
}

const PARTS: ReadonlyMap<PeriodPart, WishPeriod['part']> = new Map<PeriodPart, WishPeriod['part']>([
  ...SEASONS.map((value) => [seasonPart(value), { case: 'season', value }] as const),
  ...MONTHS.map((value) => [monthPart(value), { case: 'month', value }] as const),
]);

/** The part a field gives; the whole year for one it does not offer. */
export function readPart(value: string): PeriodPart {
  return [...PARTS.keys()].find((part) => part === value) ?? '';
}

/** Whether the group gave the wish a period or a duration. */
export function hasTiming({ period, duration }: Pick<Wish, 'period' | 'duration'>): boolean {
  return period !== undefined || duration !== undefined;
}

/** What the fields show for the period and the duration a wish has. */
export function draftOf(period: WishPeriod | undefined, duration: WishDuration | undefined): TimingDraft {
  const { part } = period ?? {};
  return {
    part: part?.case === 'season' ? seasonPart(part.value) : part?.case === 'month' ? monthPart(part.value) : '',
    year: period?.year === undefined ? '' : String(period.year),
    durationKind: duration?.kind ?? WishDurationKind.UNSPECIFIED,
    days: duration?.days === undefined ? '' : String(duration.days),
  };
}

function wholeNumber(text: string): number {
  return WHOLE_NUMBER.test(text) ? Number(text) : REFUSED_NUMBER;
}

/** The period of the fields; undefined when they are empty. */
export function periodOf({ part, year }: TimingDraft): WishPeriod | undefined {
  const typedYear = year.trim();
  if (part === '' && typedYear === '') {
    return undefined;
  }
  return create(WishPeriodSchema, {
    year: typedYear === '' ? undefined : wholeNumber(typedYear),
    part: PARTS.get(part) ?? { case: undefined },
  });
}

/** The duration of the fields; undefined when none is chosen. */
export function durationOf({ durationKind, days }: TimingDraft): WishDuration | undefined {
  if (durationKind === WishDurationKind.UNSPECIFIED) {
    return undefined;
  }
  return create(WishDurationSchema, {
    kind: durationKind,
    days: durationKind === WishDurationKind.DAYS ? wholeNumber(days.trim()) : undefined,
  });
}

/** Undefined for a season this version of the app does not know. */
export function seasonMessageId(season: WishSeason): string | undefined {
  return SEASON_MESSAGES.get(season);
}

/** Undefined for a kind of duration this version of the app does not know. */
export function durationMessageId(kind: WishDurationKind): string | undefined {
  return DURATION_MESSAGES.get(kind);
}

/** The name of a month, from 1 to 12, in the language of the user. */
export function monthName(locale: Locale, month: number): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2000, month - 1)),
  );
}
