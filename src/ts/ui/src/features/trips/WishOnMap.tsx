// The wish whose marker was clicked, under the map: enough to know which one it is, and the way to it.
import { Badge, Body1Strong, Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish } from '@voyager/grpc-client';

import { GoogleMapsLink } from './GoogleMapsLink';
import { useTripsStyles } from './styles';
import { kindMessageId } from './wishKinds';
import { WishNoteExtract } from './WishNoteExtract';
import { statusMessageId } from './wishStanding';

export interface WishOnMapProps {
  readonly wish: Wish;
  /** Goes to its card on the board. */
  readonly onOpen: () => void;
  readonly onClose: () => void;
}

export function WishOnMap({ wish, onOpen, onClose }: WishOnMapProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  return (
    <section className={styles.framedItem} aria-label={wish.text}>
      <div>
        <Body1Strong>{wish.text}</Body1Strong>{' '}
        <Badge appearance="tint">{l10n.getString(kindMessageId(wish.kind))}</Badge>{' '}
        <Badge appearance="outline">{l10n.getString(statusMessageId(wish.status))}</Badge>
      </div>
      <WishNoteExtract note={wish.note} />
      {wish.position !== undefined && <GoogleMapsLink point={wish.position} />}
      <div className={styles.row}>
        <Button size="small" onClick={onOpen}>
          {l10n.getString('wishes-map-open-wish')}
        </Button>
        <Button size="small" onClick={onClose}>
          {l10n.getString('wishes-items-leave')}
        </Button>
      </div>
    </section>
  );
}
