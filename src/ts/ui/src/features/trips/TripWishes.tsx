// The wishes of a trip, as a board: a column for each status, ordered by what the members think, but the rejected ones,
// shown on demand. Any member notes wishes, moves them along their path, gives their opinion, asks and answers questions
// about them, attaches them to a place, their destination, and deletes them (specs docs/specs/projet-envies.md,
// docs/specs/projet-tableau-et-avis-des-envies.md and docs/specs/projet-parcours-de-l-ebauche.md). The page of a wish,
// where it is changed, opens in place of the board (docs/specs/projet-design-et-ambiance.md). The look of the board is
// that of docs/specs/projet-page-du-voyage.md.
import { makeStyles, Spinner, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { memo, useState, type RefObject } from 'react';

import { WishKind, WishStatus, type Wish, type WishColumn, type WishOpinionLevel } from '@voyager/grpc-client';

import { AddWishForm } from './AddWishForm';
import { DeleteWishDialog } from './DeleteWishDialog';
import { FailureBar } from './FailureBar';
import { isRejectionNotConfirmed, isSelectionNotConfirmed } from './failures';
import { GiveOpinionDialog } from './GiveOpinionDialog';
import { LoadFailure } from './LoadFailure';
import { PlaceFilter } from './PlaceFilter';
import { RejectedWishes } from './RejectedWishes';
import { RejectWishDialog } from './RejectWishDialog';
import { SelectWishDialog } from './SelectWishDialog';
import { NARROW_BOARD } from './styles';
import { useReturnToWish } from './useReturnToWish';
import { WishBoardColumn } from './WishBoardColumn';
import { WishCard } from './WishCard';
import { WishPage, type LeaveWishPage } from './WishPage';
import { WishQuestionsDialog } from './WishQuestionsDialog';
import { WishesMap } from './WishesMap';
import { useArrangeWish, useWishBoard, type WishArrangement } from './wishesApi';
import { mustConfirm, myMustHaves } from './wishStanding';

const useStyles = makeStyles({
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  // The field of the new wish, and the filter beside it.
  tools: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalM,
  },
  // Three columns, with the most room for the wishes the group talks about; in a narrow window, these go above the two
  // others, then all go below each other. The page never scrolls sideways.
  board: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 4fr) minmax(0, 7fr) minmax(0, 4fr)',
    gap: tokens.spacingHorizontalXXL,
    [NARROW_BOARD]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      // The keyboard goes through the columns as they are seen.
      readingFlow: 'grid-order',
    },
    '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  toWorkOn: {
    [NARROW_BOARD]: { order: -1, gridColumnStart: '1', gridColumnEnd: '-1' },
  },
  // The selected wishes, then the rejected ones.
  decided: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    minWidth: 0,
  },
  // While a wish is dragged, a short column is as easy to reach as a long one.
  stretched: {
    flexGrow: 1,
  },
  // Stays in sight on a long board, where the wish that was moved may be far from its top.
  failure: {
    position: 'sticky',
    top: tokens.spacingVerticalS,
    zIndex: 1,
  },
});

/** The wish being deleted, and the one next to it (in its column, or else in another), where the focus goes once it is gone. */
interface Deletion {
  readonly wish: Wish;
  readonly neighbourId: string | undefined;
}

/**
 * The opinion being given: the wish as it was then, the opinion the user just asked for on its card, if any, and why the
 * server refused it.
 */
interface Judgement {
  readonly wish: Wish;
  readonly level?: WishOpinionLevel;
  readonly refusal?: Error;
}

/** The move the user is asked to confirm: the wish as it was then, and where it goes. */
interface MoveToConfirm {
  readonly wish: Wish;
  readonly status: WishStatus.SELECTED | WishStatus.REJECTED;
}

export interface TripWishesProps {
  readonly tripId: string;
  /** Another member deleted the trip: only the page of a wish stays, for the user to copy what they wrote there. */
  readonly isTripGone?: boolean;
  /** False behind another tab. */
  readonly isShown: boolean;
  /** Filled while a page that may hold unsaved changes is open: how to leave it. */
  readonly leaveRequestRef: RefObject<LeaveWishPage | undefined>;
}

// Memoized: the slider of the ambience draws the page of the trip again at each step, and a board is long to draw.
export const TripWishes = memo(function TripWishes({
  tripId,
  isTripGone = false,
  isShown: isTabShown,
  leaveRequestRef,
}: TripWishesProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const board = useWishBoard(tripId);
  const arrange = useArrangeWish(tripId);
  // The wish whose page is open, in place of the board, as it was then.
  const [opened, setOpened] = useState<Wish>();
  // The wishes being judged, asked about, deleted and moved, as they were then.
  const [judging, setJudging] = useState<Judgement>();
  const [questioning, setQuestioning] = useState<Wish>();
  const [deleting, setDeleting] = useState<Deletion>();
  const [confirming, setConfirming] = useState<MoveToConfirm>();
  // Why the last move failed, until something else succeeds. Apart from the mutation, which may still be running then.
  const [moveFailure, setMoveFailure] = useState<Error>();
  // The destination the board is limited to; empty for the whole board.
  const [chosenDestinationId, setChosenDestinationId] = useState('');
  // The wish being dragged, as it was then.
  const [dragged, setDragged] = useState<Wish>();
  const [showsRejected, setShowsRejected] = useState(false);

  const columns = board.data?.columns ?? [];
  const all = columns.flatMap((column) => column.wishes);
  const destinations = all.filter((wish) => wish.kind === WishKind.DESTINATION);
  const findWish = (wishId: string) => all.find((wish) => wish.wishId === wishId);
  const openedNow = opened === undefined || isTripGone ? undefined : findWish(opened.wishId);
  const attachedTo = (wishId: string) => all.filter((wish) => wish.destinationId === wishId);
  // A destination deleted meanwhile, or that is no longer one, limits nothing.
  const destinationId = destinations.some((wish) => wish.wishId === chosenDestinationId) ? chosenDestinationId : '';
  const isShown = (wish: Wish) =>
    destinationId === '' || wish.wishId === destinationId || wish.destinationId === destinationId;

  // Where the wish being dragged can go. Nowhere once another member moved it: its card is gone, and the browser says no
  // more when the drag ends.
  const draggedTo =
    dragged !== undefined && findWish(dragged.wishId)?.status === dragged.status
      ? (columns.find((column) => column.status === dragged.status)?.nextStatuses ?? [])
      : [];
  const canReject = draggedTo.includes(WishStatus.REJECTED);
  const selected = columns.find((column) => column.status === WishStatus.SELECTED);
  const rejected = columns.find((column) => column.status === WishStatus.REJECTED);
  const [returnToWish, onCardFocusChange] = useReturnToWish(
    board.data,
    (wishId) => findWish(wishId)?.status === WishStatus.REJECTED,
  );
  if (showsRejected && rejected?.wishes.length === 0) {
    // Closed again for the next one.
    setShowsRejected(false);
  }

  const otherShown = (wish: Wish) => all.find((other) => other !== wish && isShown(other));

  const clearMoveFailure = () => {
    setMoveFailure(undefined);
  };

  const arrangeWish = (arrangement: WishArrangement, focus?: FocusOptions) => {
    clearMoveFailure();
    arrange.mutate(arrangement, {
      onSuccess: () => {
        returnToWish(arrangement.wishId, focus);
      },
      onError: (error) => {
        // Something speaks against the move since the board was read: the dialog says what once it is read again.
        const wish = findWish(arrangement.wishId);
        if (wish !== undefined && isSelectionNotConfirmed(error)) {
          setConfirming({ wish, status: WishStatus.SELECTED });
        } else if (wish !== undefined && isRejectionNotConfirmed(error)) {
          setConfirming({ wish, status: WishStatus.REJECTED });
        } else {
          setMoveFailure(error);
        }
      },
    });
  };

  const moveWish = (wishId: string, status: WishStatus, focus?: FocusOptions) => {
    const wish = findWish(wishId);
    // No longer there, already moved there by another member, or the board is changing.
    if (wish === undefined || wish.status === status || arrange.isPending) {
      return;
    }
    if ((status === WishStatus.SELECTED || status === WishStatus.REJECTED) && mustConfirm(wish, status)) {
      setConfirming({ wish, status });
      return;
    }
    arrangeWish({ kind: 'status', wishId, status, confirmed: false }, focus);
  };

  const columnOf = (column: WishColumn, look: { className?: string; dropHint?: string } = {}) => {
    const shown = column.wishes.filter(isShown);
    return (
      <WishBoardColumn
        key={column.status}
        status={column.status}
        count={shown.length}
        acceptsDrop={draggedTo.includes(column.status)}
        {...look}
        onDropWish={(wishId) => {
          setDragged(undefined);
          // The member drags where they look: the page does not scroll to the wish.
          moveWish(wishId, column.status, { preventScroll: true });
        }}
      >
        {shown.map((wish, index) => (
          <WishCard
            key={wish.wishId}
            wish={wish}
            nextStatuses={column.nextStatuses}
            destinations={destinations}
            arranging={arrange.isPending}
            onArrange={arrangeWish}
            onMove={(status) => {
              moveWish(wish.wishId, status);
            }}
            onFocusChange={(hasFocus) => {
              onCardFocusChange(wish.wishId, hasFocus);
            }}
            onDragChange={(dragging) => {
              setDragged(dragging ? wish : undefined);
            }}
            onOpenOpinion={(level, refusal) => {
              clearMoveFailure();
              setJudging({ wish, level, refusal });
            }}
            onOpinionGiven={() => {
              clearMoveFailure();
              returnToWish(wish.wishId);
            }}
            onOpinionFailed={setMoveFailure}
            onOpenQuestions={() => {
              setQuestioning(wish);
            }}
            onOpen={() => {
              setOpened(wish);
            }}
            onDelete={() => {
              setDeleting({
                wish,
                neighbourId: (shown[index + 1] ?? shown[index - 1] ?? otherShown(wish))?.wishId,
              });
            }}
          />
        ))}
      </WishBoardColumn>
    );
  };

  const MoveDialog = confirming?.status === WishStatus.SELECTED ? SelectWishDialog : RejectWishDialog;

  if (isTripGone && opened === undefined) {
    return null;
  }

  return (
    <section className={styles.section} aria-label={l10n.getString('wishes-title')}>
      {moveFailure !== undefined && !isTripGone && (
        <div className={styles.failure}>
          <FailureBar error={moveFailure} />
        </div>
      )}
      {opened !== undefined && (
        <WishPage
          key={opened.wishId}
          opened={opened}
          // Gone only once the board says so, not while it is unknown.
          wish={board.data === undefined && !isTripGone ? opened : openedNow}
          attached={attachedTo(opened.wishId)}
          destination={destinations.find((wish) => wish.wishId === openedNow?.destinationId)}
          others={all.flatMap(({ wishId, position }) =>
            position === undefined || wishId === opened.wishId ? [] : [position],
          )}
          nextStatuses={columns.find((column) => column.status === openedNow?.status)?.nextStatuses ?? []}
          fileVolume={board.data?.fileVolume}
          arranging={arrange.isPending}
          isShown={isTabShown}
          readError={isTripGone ? null : board.error}
          onReadAgain={async () => (await board.refetch()).isSuccess}
          leaveRequestRef={leaveRequestRef}
          onGiveOpinion={() => {
            if (openedNow !== undefined) {
              setJudging({ wish: openedNow });
            }
          }}
          onOpenQuestions={() => {
            setQuestioning(openedNow);
          }}
          onMove={(status) => {
            moveWish(opened.wishId, status);
          }}
          onClose={() => {
            // A limited board may hide it, once it has another type.
            if (openedNow !== undefined && !isShown(openedNow)) {
              setChosenDestinationId('');
            }
            setOpened(undefined);
            returnToWish(opened.wishId);
          }}
        />
      )}
      {/* The board stays as the user left it, with what they were typing, behind the page of a wish. */}
      <div hidden={opened !== undefined}>
        <div className={styles.section}>
          {board.isPending && <Spinner label={l10n.getString('trips-loading')} />}
          {board.isError && <LoadFailure error={board.error} onRetry={() => void board.refetch()} />}
          {/* Not before the first answer: a trip without a wish only shows this, in large. Then always there, even while
              the board is read again after a failure, with what the member is typing. */}
          {(board.data !== undefined || board.isFetched) && (
            <div className={styles.tools}>
              <AddWishForm
                tripId={tripId}
                isFirst={board.data !== undefined && all.length === 0}
                onAdded={() => {
                  // The new wish has no destination: a limited board would hide it.
                  setChosenDestinationId('');
                  // A later success clears the failure of a move, which would otherwise stay above the board.
                  clearMoveFailure();
                }}
              />
              {destinations.length > 0 && (
                <PlaceFilter places={destinations} chosenId={destinationId} onChoose={setChosenDestinationId} />
              )}
            </div>
          )}
          {all.length > 0 && (
            <div className={styles.board}>
              {columns
                .filter(({ status }) => status !== WishStatus.SELECTED && status !== WishStatus.REJECTED)
                .map((column) =>
                  columnOf(column, {
                    className: column.status === WishStatus.TO_WORK_ON ? styles.toWorkOn : undefined,
                  }),
                )}
              <div className={styles.decided}>
                {selected !== undefined &&
                  columnOf(selected, {
                    className: draggedTo.includes(WishStatus.SELECTED) ? styles.stretched : undefined,
                  })}
                {rejected !== undefined && (
                  <RejectedWishes
                    count={rejected.wishes.filter(isShown).length}
                    isOpen={showsRejected}
                    onOpenChange={setShowsRejected}
                    isTarget={canReject}
                  >
                    {columnOf(rejected, {
                      dropHint: canReject ? l10n.getString('wishes-rejected-drop') : undefined,
                    })}
                  </RejectedWishes>
                )}
              </div>
            </div>
          )}
          {all.length > 0 && (
            <WishesMap
              wishes={all.filter(isShown)}
              onOpenWish={(wishId) => {
                setOpened(findWish(wishId));
              }}
            />
          )}
        </div>
      </div>
      {judging !== undefined && (
        <GiveOpinionDialog
          {...judging}
          mustHaves={myMustHaves(all)}
          onDone={() => {
            setJudging(undefined);
            returnToWish(judging.wish.wishId);
            clearMoveFailure();
          }}
          onCancel={() => {
            setJudging(undefined);
            returnToWish(judging.wish.wishId);
          }}
        />
      )}
      {questioning !== undefined && (
        <WishQuestionsDialog
          wish={findWish(questioning.wishId) ?? questioning}
          readError={board.error}
          onReadAgain={() => void board.refetch()}
          onClose={() => {
            setQuestioning(undefined);
            returnToWish(questioning.wishId);
          }}
        />
      )}
      {confirming !== undefined && (
        <MoveDialog
          wish={findWish(confirming.wish.wishId) ?? confirming.wish}
          reading={board.isFetching}
          readError={board.error}
          onMoved={() => {
            setConfirming(undefined);
            returnToWish(confirming.wish.wishId);
            clearMoveFailure();
          }}
          onCancel={() => {
            setConfirming(undefined);
            returnToWish(confirming.wish.wishId);
          }}
        />
      )}
      {deleting !== undefined && (
        <DeleteWishDialog
          wish={deleting.wish}
          attached={attachedTo(deleting.wish.wishId)}
          onDeleted={() => {
            setDeleting(undefined);
            returnToWish(deleting.neighbourId);
            clearMoveFailure();
          }}
          onCancel={() => {
            setDeleting(undefined);
            returnToWish(deleting.wish.wishId);
          }}
        />
      )}
    </section>
  );
});
