// The wishes of a trip, as a board: a column for each status, ordered by what the members think. Any member notes
// wishes, changes them, moves them along their path, gives their opinion, asks and answers questions about them, puts
// them on the map, says when and for how long, links them to web pages, adds images and PDF files, attaches them to
// a place, their destination, and deletes them (specs docs/specs/projet-envies.md,
// docs/specs/projet-tableau-et-avis-des-envies.md, docs/specs/projet-parcours-de-l-ebauche.md,
// docs/specs/projet-details-d-une-envie.md and docs/specs/projet-images-et-pieces-jointes.md).
import { Body1, Field, makeStyles, mergeClasses, Select, Spinner, Title2, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { memo, useRef, useState } from 'react';

import { WishKind, WishStatus, type Wish } from '@voyager/grpc-client';

import { AddWishForm } from './AddWishForm';
import { ChangeWishForm } from './ChangeWishForm';
import { DeleteWishDialog } from './DeleteWishDialog';
import { FailureBar } from './FailureBar';
import { isRejectionNotConfirmed, isSelectionNotConfirmed } from './failures';
import { GiveOpinionDialog } from './GiveOpinionDialog';
import { LoadFailure } from './LoadFailure';
import { RejectWishDialog } from './RejectWishDialog';
import { SelectWishDialog } from './SelectWishDialog';
import { useTripsStyles } from './styles';
import { useReturnToWish } from './useReturnToWish';
import { WishAttachmentsDialog } from './WishAttachmentsDialog';
import { WishBoardColumn } from './WishBoardColumn';
import { WishCard } from './WishCard';
import { WishImagesDialog } from './WishImagesDialog';
import { WishLinksDialog } from './WishLinksDialog';
import { WishQuestionsDialog } from './WishQuestionsDialog';
import { WishesMap } from './WishesMap';
import { useArrangeWish, useWishBoard, type WishArrangement } from './wishesApi';
import { WishNoteDialog } from './WishNoteDialog';
import { WishPositionDialog } from './WishPositionDialog';
import { mustConfirm, myMustHaves } from './wishStanding';
import { hasTiming } from './wishTiming';
import { WishTimingDialog } from './WishTimingDialog';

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

// Memoized: the slider of the ambience draws the page of the trip again at each step, and a board is long to draw.
export const TripWishes = memo(function TripWishes({ tripId }: { readonly tripId: string }) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const board = useWishBoard(tripId);
  const arrange = useArrangeWish(tripId);
  // The wishes being changed, judged, asked about, annotated, placed, timed, linked, illustrated, documented, deleted
  // and moved, as they were then. Apart: the others leave alone what is typed in the form.
  const [changing, setChanging] = useState<Wish>();
  const [judging, setJudging] = useState<Wish>();
  const [questioning, setQuestioning] = useState<Wish>();
  const [annotating, setAnnotating] = useState<Wish>();
  const [placing, setPlacing] = useState<Wish>();
  const [timing, setTiming] = useState<Wish>();
  const [linking, setLinking] = useState<Wish>();
  const [illustrating, setIllustrating] = useState<Wish>();
  const [documenting, setDocumenting] = useState<Wish>();
  const [deleting, setDeleting] = useState<Deletion>();
  const [confirming, setConfirming] = useState<MoveToConfirm>();
  // Why the last move failed, until something else succeeds. Apart from the mutation, which may still be running then.
  const [moveFailure, setMoveFailure] = useState<Error>();
  // The destination the board is limited to; empty for the whole board.
  const [chosenDestinationId, setChosenDestinationId] = useState('');
  const changeField = useRef<HTMLInputElement>(null);
  // Where the wish being dragged can go, which the browser does not tell the columns. Not a state: nothing shows it.
  const draggedTo = useRef<readonly WishStatus[]>([]);
  const returnToWish = useReturnToWish();

  const columns = board.data?.columns ?? [];
  const all = columns.flatMap((column) => column.wishes);
  const destinations = all.filter((wish) => wish.kind === WishKind.DESTINATION);
  const findWish = (wishId: string) => all.find((wish) => wish.wishId === wishId);
  // The wish being changed as it is now: another member may have attached, placed or timed it since the form opened.
  const changingNow = changing === undefined ? undefined : findWish(changing.wishId);
  const attachedTo = (wishId: string) => all.filter((wish) => wish.destinationId === wishId);
  // A destination deleted meanwhile, or that is no longer one, limits nothing.
  const destinationId = destinations.some((wish) => wish.wishId === chosenDestinationId) ? chosenDestinationId : '';
  const isShown = (wish: Wish) =>
    destinationId === '' || wish.wishId === destinationId || wish.destinationId === destinationId;

  const otherShown = (wish: Wish) => all.find((other) => other !== wish && isShown(other));

  const startChange = (wish: Wish) => {
    if (changing === undefined) {
      setChanging(wish);
    } else {
      // One form at a time: the member saves or cancels the open one first, so that nothing typed is lost.
      changeField.current?.focus();
    }
  };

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

  return (
    <section className={styles.section} aria-label={l10n.getString('wishes-title')}>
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
        {changing !== undefined && (
          <ChangeWishForm
            wish={changing}
            destinationId={changingNow?.destinationId ?? ''}
            hasPosition={changingNow?.position !== undefined}
            hasTiming={changingNow !== undefined && hasTiming(changingNow)}
            attached={attachedTo(changing.wishId)}
            textField={changeField}
            onSaved={() => {
              setChanging(undefined);
              returnToWish(changing.wishId);
              clearMoveFailure();
            }}
            onCancel={() => {
              setChanging(undefined);
              returnToWish(changing.wishId);
            }}
          />
        )}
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
      {moveFailure !== undefined && (
        <div className={styles.failure}>
          <FailureBar error={moveFailure} />
        </div>
      )}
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
                    onOpenNote={() => {
                      setAnnotating(wish);
                    }}
                    onOpenPosition={() => {
                      setPlacing(wish);
                    }}
                    onOpenTiming={() => {
                      setTiming(wish);
                    }}
                    onOpenLinks={() => {
                      setLinking(wish);
                    }}
                    onOpenImages={() => {
                      setIllustrating(wish);
                    }}
                    onOpenAttachments={() => {
                      setDocumenting(wish);
                    }}
                    onChange={() => {
                      startChange(wish);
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
            // A limited board may hide it.
            setChosenDestinationId('');
            returnToWish(wishId);
          }}
        />
      )}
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
      {annotating !== undefined && (
        <WishNoteDialog
          wish={findWish(annotating.wishId) ?? annotating}
          readError={board.error}
          onReadAgain={() => void board.refetch()}
          onClose={() => {
            setAnnotating(undefined);
            returnToWish(annotating.wishId);
          }}
        />
      )}
      {placing !== undefined && (
        <WishPositionDialog
          wish={findWish(placing.wishId) ?? placing}
          others={all.flatMap(({ wishId, position }) =>
            position === undefined || wishId === placing.wishId ? [] : [position],
          )}
          readError={board.error}
          onReadAgain={() => void board.refetch()}
          onClose={() => {
            setPlacing(undefined);
            returnToWish(placing.wishId);
          }}
        />
      )}
      {timing !== undefined && (
        <WishTimingDialog
          wish={findWish(timing.wishId) ?? timing}
          onSaved={() => {
            setTiming(undefined);
            returnToWish(timing.wishId);
            clearMoveFailure();
          }}
          onCancel={() => {
            setTiming(undefined);
            returnToWish(timing.wishId);
          }}
        />
      )}
      {linking !== undefined && (
        <WishLinksDialog
          wish={findWish(linking.wishId) ?? linking}
          readError={board.error}
          onReadAgain={() => void board.refetch()}
          onClose={() => {
            setLinking(undefined);
            returnToWish(linking.wishId);
          }}
        />
      )}
      {illustrating !== undefined && (
        <WishImagesDialog
          wish={findWish(illustrating.wishId) ?? illustrating}
          fileVolume={board.data?.fileVolume}
          readError={board.error}
          onReadAgain={() => void board.refetch()}
          onClose={() => {
            setIllustrating(undefined);
            returnToWish(illustrating.wishId);
          }}
        />
      )}
      {documenting !== undefined && (
        <WishAttachmentsDialog
          wish={findWish(documenting.wishId) ?? documenting}
          fileVolume={board.data?.fileVolume}
          readError={board.error}
          onReadAgain={() => void board.refetch()}
          onClose={() => {
            setDocumenting(undefined);
            returnToWish(documenting.wishId);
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
            // Its form, if it is the open one, has nothing left to save.
            setChanging((open) => (open?.wishId === deleting.wish.wishId ? undefined : open));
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
