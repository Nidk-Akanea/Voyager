// Asks before a move that something speaks against, and says what: what a selected wish lacks, or who wants the wish
// that is rejected.
import type { ReactNode } from 'react';

import type { Wish, WishStatus } from '@voyager/grpc-client';

import { ConfirmDialog } from './ConfirmDialog';
import { isStatusChangeNotAllowed } from './failures';
import { useArrangeWish } from './wishesApi';

/** What the dialogs of each move are given. */
export interface MoveDialogProps {
  /** The wish as the board shows it now, or as it was if it is no longer there. */
  readonly wish: Wish;
  /** The board is being read, or could not be: what speaks against the move may not be known. */
  readonly reading: boolean;
  readonly readError: unknown;
  readonly onMoved: () => void;
  readonly onCancel: () => void;
}

export interface ConfirmMoveDialogProps extends MoveDialogProps {
  readonly status: WishStatus;
  readonly title: string;
  readonly confirmLabel: string;
  /** Whether the board shows something against the move: without it, the user confirms only a board just read. */
  readonly hasReason: boolean;
  readonly children: ReactNode;
}

export function ConfirmMoveDialog({
  wish,
  reading,
  readError,
  onMoved,
  onCancel,
  status,
  title,
  confirmLabel,
  hasReason,
  children,
}: ConfirmMoveDialogProps) {
  const move = useArrangeWish(wish.tripId);
  const isUnknown = !hasReason && (reading || readError !== null);

  return (
    <ConfirmDialog
      title={title}
      confirmLabel={confirmLabel}
      pending={move.isPending}
      // Moved by another member meanwhile: asking again would fail the same way.
      confirmDisabled={isUnknown || isStatusChangeNotAllowed(move.error)}
      error={move.error ?? (isUnknown ? readError : null)}
      onConfirm={() => {
        move.mutate({ kind: 'status', wishId: wish.wishId, status, confirmed: true }, { onSuccess: onMoved });
      }}
      onCancel={onCancel}
    >
      {children}
    </ConfirmDialog>
  );
}
