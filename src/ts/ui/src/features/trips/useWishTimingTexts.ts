// The period and the duration of a wish, as the user reads them, such as « été 2027 » and « 10 jours ».
import { useLocalization } from '@fluent/react';

import { WishDurationKind, type Wish } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { durationMessageId, monthName, seasonMessageId } from './wishTiming';

export type WishTimingParts = Partial<Pick<Wish, 'period' | 'duration'>>;

/** Each is empty when the group did not say it, or for what this version of the app does not know. */
export function useWishTimingTexts({ period, duration }: WishTimingParts): {
  readonly period: string;
  readonly duration: string;
} {
  const { l10n } = useLocalization();
  const { locale } = useAppContext();

  const textOf = (messageId: string | undefined) => (messageId === undefined ? '' : l10n.getString(messageId));

  let part = '';
  if (period?.part.case === 'month') {
    part = monthName(locale, period.part.value);
  } else if (period?.part.case === 'season') {
    part = textOf(seasonMessageId(period.part.value));
  }
  // As text: a number would be written with a thousands separator.
  const year = period?.year?.toString() ?? '';

  let durationText = '';
  if (duration?.kind === WishDurationKind.DAYS) {
    durationText = l10n.getString('wishes-duration-days', { count: duration.days ?? 0 });
  } else if (duration !== undefined) {
    durationText = textOf(durationMessageId(duration.kind));
  }

  return {
    period: part !== '' && year !== '' ? l10n.getString('wishes-period-with-year', { part, year }) : part + year,
    duration: durationText,
  };
}
