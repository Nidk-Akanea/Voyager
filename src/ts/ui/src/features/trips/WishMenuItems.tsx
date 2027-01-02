// The menu of a wish: another column, the opinion of the user, its questions, its destination, its deletion. Apart from
// the card, so that a long board draws the items of the open menu only.
import { MenuDivider, MenuItem } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish, WishStatus } from '@voyager/grpc-client';

import type { WishArrangement } from './wishesApi';
import { isAttachable } from './wishKinds';
import { canHaveQuestions, myOpinion, statusMessageId } from './wishStanding';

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
  readonly onGiveOpinion: () => void;
  readonly onOpenQuestions: () => void;
  readonly onDelete: () => void;
}

export function WishMenuItems({
  wish,
  nextStatuses,
  destinations,
  arranging,
  onArrange,
  onMove,
  onGiveOpinion,
  onOpenQuestions,
  onDelete,
}: WishMenuItemsProps) {
  const { l10n } = useLocalization();
  const { wishId } = wish;
  const questionCount = wish.questions.length;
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
      <MenuItem onClick={onGiveOpinion}>
        {l10n.getString(myOpinion(wish) === undefined ? 'wishes-opinion-give' : 'wishes-opinion-change')}
      </MenuItem>
      {(questionCount > 0 || canHaveQuestions(wish)) && (
        <MenuItem onClick={onOpenQuestions}>
          {l10n.getString(questionCount === 0 ? 'wishes-questions-none-yet' : 'wishes-questions-count', {
            count: questionCount,
          })}
        </MenuItem>
      )}
      <MenuDivider />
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
