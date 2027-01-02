// The period and the duration of a wish on its page, such as « Période : été 2027 » and « Durée : 10 jours ».
import { Caption1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useWishTimingTexts, type WishTimingParts } from './useWishTimingTexts';

export function WishTimingText(timing: WishTimingParts) {
  const { l10n } = useLocalization();
  const { period, duration } = useWishTimingTexts(timing);
  return (
    <>
      {period !== '' && <Caption1>{l10n.getString('wishes-period', { period })}</Caption1>}
      {duration !== '' && <Caption1>{l10n.getString('wishes-duration', { duration })}</Caption1>}
    </>
  );
}
