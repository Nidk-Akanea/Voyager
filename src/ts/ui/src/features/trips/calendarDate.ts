// Calendar dates (a birth date): a day, without time nor time zone, as google.type.Date carries it.
import { create } from '@bufbuild/protobuf';

import { CalendarDateSchema, type CalendarDate } from '@voyager/grpc-client';

import type { Locale } from '../../i18n/localization';

const INPUT_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The date of a date field (`YYYY-MM-DD`), or undefined when the field is empty. The server checks the rest: a date
 * that does not exist, or one in the future, is refused with its reason.
 */
export function fromInputValue(value: string): CalendarDate | undefined {
  const match = INPUT_DATE.exec(value.trim());
  if (match === null) {
    return undefined;
  }
  return create(CalendarDateSchema, { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) });
}

/** The value of a date field for a date; empty without one. */
export function toInputValue(date: CalendarDate | undefined): string {
  if (date === undefined) {
    return '';
  }
  const pad = (value: number, length: number) => value.toString().padStart(length, '0');
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/** A date as the user reads it, in their language (« 15 mars 1990 »). */
export function formatCalendarDate(date: CalendarDate, locale: Locale): string {
  // A calendar date has no time zone: written at midnight UTC, and read back in UTC, it stays the same day.
  const day = new Date(0);
  day.setUTCFullYear(date.year, date.month - 1, date.day);
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(day);
}
