// Asks before rejecting a wish some members cannot do without, and names them (spec of the board, "L'avis", rule 8).
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishStatus, type Wish } from '@voyager/grpc-client';

import { ConfirmDialog } from './ConfirmDialog';
import { isStatusChangeNotAllowed } from './failures';
import { giverOf, useMemberName } from './useMemberName';
import { useArrangeWish } from './wishesApi';
import { mustHaveOpinions } from './wishStanding';

export interface RejectWishDialogProps {
  /** The wish as the board shows it now, or as it was if it is no longer there. */
  readonly wish: Wish;
  /** The board is being read, or could not be: who cannot do without the wish may not be known. */
  readonly reading: boolean;
  readonly readError: unknown;
  readonly onRejected: () => void;
  readonly onCancel: () => void;
}

export function RejectWishDialog({ wish, reading, readError, onRejected, onCancel }: RejectWishDialogProps) {
  const { l10n } = useLocalization();
  const memberName = useMemberName();
  const reject = useArrangeWish(wish.tripId);
  const members = mustHaveOpinions(wish);
  const isUnknown = members.length === 0 && (reading || readError !== null);

  return (
    <ConfirmDialog
      title={l10n.getString('wishes-reject-title', { text: wish.text })}
      confirmLabel={l10n.getString('wishes-reject')}
      pending={reject.isPending}
      // Moved by another member meanwhile: asking again would fail the same way.
      confirmDisabled={isUnknown || isStatusChangeNotAllowed(reject.error)}
      error={reject.error ?? (isUnknown ? readError : null)}
      onConfirm={() => {
        reject.mutate(
          { kind: 'status', wishId: wish.wishId, status: WishStatus.REJECTED, confirmed: true },
          { onSuccess: onRejected },
        );
      }}
      onCancel={onCancel}
    >
      {members.length > 0 && (
        <>
          <Body1 as="p">{l10n.getString('wishes-reject-must-have')}</Body1>
          <ul>
            {members.map((opinion, index) => (
              <li key={index}>{memberName(giverOf(opinion))}</li>
            ))}
          </ul>
        </>
      )}
      <Body1 as="p">{l10n.getString('wishes-reject-keeps')}</Body1>
    </ConfirmDialog>
  );
}
