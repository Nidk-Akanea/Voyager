// Instants the server gives, as the user reads them: in their language and in their time zone.
import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt';

import type { Locale } from '../../i18n/localization';

// One for each language, precision and time zone: making one is slow, and a trip may have hundreds of wishes.
const FORMATS = new Map<string, Intl.DateTimeFormat>();

// Tells the present time zone of the computer apart from the one it had before a journey, which a format would keep.
// Asking for its name is as slow as making a format: its offsets in winter and in summer are enough.
function zoneMark(): string {
  const year = new Date().getFullYear();
  return [0, 6].map((month) => new Date(year, month, 1).getTimezoneOffset()).join('/');
}

function format(locale: Locale, instant: Timestamp | undefined, options: Intl.DateTimeFormatOptions): string {
  if (instant === undefined) {
    return '—';
  }
  const key = `${locale} ${options.timeStyle ?? ''} ${zoneMark()}`;
  const known = FORMATS.get(key) ?? new Intl.DateTimeFormat(locale, options);
  FORMATS.set(key, known);
  return known.format(timestampDate(instant));
}

/** Such as « 20 décembre 2026 ». */
export function dayOf(locale: Locale, instant: Timestamp | undefined): string {
  return format(locale, instant, { dateStyle: 'long' });
}

/** Such as « 20 décembre 2026 à 14:05 ». */
export function momentOf(locale: Locale, instant: Timestamp | undefined): string {
  return format(locale, instant, { dateStyle: 'long', timeStyle: 'short' });
}
