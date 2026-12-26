// The menu of a wish: another column, its destination, its deletion. Apart from the card, so that a long board draws the
// items of the open menu only.
import { MenuDivider, MenuItem } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish, WishStatus } from '@voyager/grpc-client';

import type { WishArrangement } from './wishesApi';
import { isAttachable } from './wishKinds';
import { statusMessageId } from './wishStanding';

export interface WishMenuItemsProps {
  readonly wish: Wish;
  /** The statuses it can take, as the server says. */
  readonly nextStatuses: readonly WishStatus[];
  /** The destinations of the trip, to attach the wish to one. */
  readonly destinations: readonly Wish[];
  /** The board is changing: no other move until it is read again. */
  readonly arranging: boolean;
  readonly onArrange: (arrangement: WishArrangement) => void;
  readonly onMove: (status: WishStatus) => void;
  readonly onDelete: () => void;
}

export function WishMenuItems({
  wish,
  nextStatuses,
  destinations,
  arranging,
  onArrange,
  onMove,
  onDelete,
}: WishMenuItemsProps) {
  const { l10n } = useLocalization();
  const { wishId } = wish;
  const otherDestinations = isAttachable(wish.kind)
    ? destinations.filter((candidate) => candidate.wishId !== wish.destinationId)
    : [];

  return (
    <>
      {nextStatuses.map((status) => (
        <MenuItem
          key={status}
          disabled={arranging}
          onClick={() => {
            onMove(status);
          }}
        >
          {l10n.getString('wishes-move-to', { status: l10n.getString(statusMessageId(status)) })}
        </MenuItem>
      ))}
      {nextStatuses.length > 0 && <MenuDivider />}
      {wish.destinationId !== '' && (
        <MenuItem
          disabled={arranging}
          onClick={() => {
            onArrange({ kind: 'detach', wishId });
          }}
        >
          {l10n.getString('wishes-detach')}
        </MenuItem>
      )}
      <MenuItem onClick={onDelete}>{l10n.getString('trips-delete')}</MenuItem>
      {/* Last: a trip may have many destinations. */}
      {otherDestinations.length > 0 && <MenuDivider />}
      {otherDestinations.map((candidate) => (
        <MenuItem
          key={candidate.wishId}
          disabled={arranging}
          onClick={() => {
            onArrange({ kind: 'attach', wishId, destinationId: candidate.wishId });
          }}
        >
          {l10n.getString('wishes-attach-to', { destination: candidate.text })}
        </MenuItem>
      ))}
    </>
  );
}
