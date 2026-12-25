// Who noted a wish, and when, as the user reads it.
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { useLocalization } from '@fluent/react';

import type { Wish } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import type { Locale } from '../../i18n/localization';

// One for each language: making one is slow, and a trip may have hundreds of wishes.
const DATE_FORMATS = new Map<Locale, Intl.DateTimeFormat>();

function dateFormat(locale: Locale): Intl.DateTimeFormat {
  const format = DATE_FORMATS.get(locale) ?? new Intl.DateTimeFormat(locale, { dateStyle: 'long' });
  DATE_FORMATS.set(locale, format);
  return format;
}

/** Such as « Notée par Member B le 20 décembre 2026 », the day in the time zone of the user. */
export function useNotedBy(wish: Wish): string {
  const { l10n } = useLocalization();
  const { locale } = useAppContext();
  const date = wish.notedAt === undefined ? '—' : dateFormat(locale).format(timestampDate(wish.notedAt));
  if (wish.notedByMe) {
    return l10n.getString('wishes-noted-by-me', { date });
  }
  // No name: the author left the group, or their account no longer exists (spec, "Cas limites").
  return wish.authorName === ''
    ? l10n.getString('wishes-noted-by-former-member', { date })
    : l10n.getString('wishes-noted-by', { author: wish.authorName, date });
}
