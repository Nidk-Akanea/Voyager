// The wishes of a trip, as a board: a column for each status, ordered by what the members think. Any member notes
// wishes, moves them along their path, gives their opinion, asks and answers questions about them, attaches them to a
// place, their destination, and deletes them (specs docs/specs/projet-envies.md,
// docs/specs/projet-tableau-et-avis-des-envies.md and docs/specs/projet-parcours-de-l-ebauche.md). The page of a wish,
// where it is changed, opens in place of the board (docs/specs/projet-design-et-ambiance.md).
import { Body1, Field, makeStyles, mergeClasses, Select, Spinner, Title2, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { memo, useRef, useState, type RefObject } from 'react';

import { WishKind, WishStatus, type Wish } from '@voyager/grpc-client';

import { AddWishForm } from './AddWishForm';
import { DeleteWishDialog } from './DeleteWishDialog';
import { FailureBar } from './FailureBar';
import { isRejectionNotConfirmed, isSelectionNotConfirmed } from './failures';
import { GiveOpinionDialog } from './GiveOpinionDialog';
import { LoadFailure } from './LoadFailure';
import { RejectWishDialog } from './RejectWishDialog';
import { SelectWishDialog } from './SelectWishDialog';
import { useTripsStyles } from './styles';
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
  // The four columns side by side; in a narrow window, the last ones go below. The page never scrolls sideways.
  board: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: tokens.spacingHorizontalM,
    // Room for the outline of a column a wish is dragged over.
    padding: tokens.strokeWidthThick,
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
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const board = useWishBoard(tripId);
  const arrange = useArrangeWish(tripId);
  // The wish whose page is open, in place of the board, as it was then.
  const [opened, setOpened] = useState<Wish>();
  // The wishes being judged, asked about, deleted and moved, as they were then.
  const [judging, setJudging] = useState<Wish>();
  const [questioning, setQuestioning] = useState<Wish>();
  const [deleting, setDeleting] = useState<Deletion>();
  const [confirming, setConfirming] = useState<MoveToConfirm>();
  // Why the last move failed, until something else succeeds. Apart from the mutation, which may still be running then.
  const [moveFailure, setMoveFailure] = useState<Error>();
  // The destination the board is limited to; empty for the whole board.
  const [chosenDestinationId, setChosenDestinationId] = useState('');
  // Where the wish being dragged can go, which the browser does not tell the columns. Not a state: nothing shows it.
  const draggedTo = useRef<readonly WishStatus[]>([]);
  const returnToWish = useReturnToWish();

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
            setJudging(openedNow);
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
          <div className={mergeClasses(shared.content, shared.card)}>
            <Title2 as="h2">{l10n.getString('wishes-title')}</Title2>
            <Body1>{l10n.getString('wishes-intro')}</Body1>
            <AddWishForm
              tripId={tripId}
              onAdded={() => {
                // The new wish has no destination: a limited board would hide it.
                setChosenDestinationId('');
                // A later success clears the failure of a move, which would otherwise stay above the board.
                clearMoveFailure();
              }}
            />
            {destinations.length > 0 && (
              <Field label={l10n.getString('wishes-limit')}>
                <Select
                  value={destinationId}
                  onChange={(_, data) => {
                    setChosenDestinationId(data.value);
                  }}
                >
                  <option value="">{l10n.getString('wishes-limit-none')}</option>
                  {destinations.map((destination) => (
                    <option key={destination.wishId} value={destination.wishId}>
                      {destination.text}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {board.isPending && <Spinner label={l10n.getString('trips-loading')} />}
            {board.isError && <LoadFailure error={board.error} onRetry={() => void board.refetch()} />}
            {board.data !== undefined && all.length === 0 && <Body1>{l10n.getString('wishes-none')}</Body1>}
          </div>
          {all.length > 0 && (
            <div className={styles.board}>
              {columns.map((column) => {
                const shown = column.wishes.filter(isShown);
                return (
                  <WishBoardColumn
                    key={column.status}
                    status={column.status}
                    count={shown.length}
                    accepts={() => draggedTo.current.includes(column.status)}
                    onDropWish={(wishId) => {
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
                        onDragChange={(dragging) => {
                          draggedTo.current = dragging ? column.nextStatuses : [];
                        }}
                        onGiveOpinion={() => {
                          setJudging(wish);
                        }}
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
              })}
            </div>
          )}
          {all.length > 0 && (
            <WishesMap
              wishes={all}
              onOpenWish={(wishId) => {
                setOpened(findWish(wishId));
              }}
            />
          )}
        </div>
      </div>
      {judging !== undefined && (
        <GiveOpinionDialog
          wish={judging}
          mustHaves={myMustHaves(all)}
          onDone={() => {
            setJudging(undefined);
            returnToWish(judging.wishId);
            clearMoveFailure();
          }}
          onCancel={() => {
            setJudging(undefined);
            returnToWish(judging.wishId);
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
