// The period and the duration of a wish on its card, such as « Période : été 2027 » and « Durée : 10 jours ».
import { Caption1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishDurationKind, type Wish } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { durationMessageId, monthName, seasonMessageId } from './wishTiming';

export function WishTimingText({ period, duration }: Partial<Pick<Wish, 'period' | 'duration'>>) {
  const { l10n } = useLocalization();
  const { locale } = useAppContext();

  // Empty for what this version of the app does not know.
  const textOf = (messageId: string | undefined) => (messageId === undefined ? '' : l10n.getString(messageId));

  let part = '';
  if (period?.part.case === 'month') {
    part = monthName(locale, period.part.value);
  } else if (period?.part.case === 'season') {
    part = textOf(seasonMessageId(period.part.value));
  }
  // As text: a number would be written with a thousands separator.
  const year = period?.year?.toString() ?? '';
  const periodText =
    part !== '' && year !== '' ? l10n.getString('wishes-period-with-year', { part, year }) : part + year;

  let durationText = '';
  if (duration?.kind === WishDurationKind.DAYS) {
    durationText = l10n.getString('wishes-duration-days', { count: duration.days ?? 0 });
  } else if (duration !== undefined) {
    durationText = textOf(durationMessageId(duration.kind));
  }

  return (
    <>
      {periodText !== '' && <Caption1>{l10n.getString('wishes-period', { period: periodText })}</Caption1>}
      {durationText !== '' && <Caption1>{l10n.getString('wishes-duration', { duration: durationText })}</Caption1>}
    </>
  );
}
