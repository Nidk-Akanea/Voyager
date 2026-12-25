// The wishes of a trip: any member notes them, changes them, puts them in order, attaches them to a destination and
// deletes them (spec docs/specs/projet-envies.md).
import { Body1, makeStyles, mergeClasses, Spinner, Title2, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import { WishKind, type Wish } from '@voyager/grpc-client';

import { AddWishForm } from './AddWishForm';
import { ChangeWishForm } from './ChangeWishForm';
import { DeleteWishDialog } from './DeleteWishDialog';
import { FailureBar } from './FailureBar';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { useReturnToWish } from './useReturnToWish';
import { useArrangeWish, useWishes, type WishArrangement } from './wishesApi';
import { WishRow } from './WishRow';

const useStyles = makeStyles({
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  attached: {
    paddingInlineStart: tokens.spacingHorizontalXXL,
  },
  // Stays in sight in a long list, where the wish that was moved may be far from its top.
  failure: {
    position: 'sticky',
    top: tokens.spacingVerticalS,
    zIndex: 1,
  },
});

/** The wish being deleted, and the one next to it in the list, where the focus goes once it is gone. */
interface Deletion {
  readonly wish: Wish;
  readonly neighbourId: string | undefined;
}

export function TripWishes({ tripId }: { readonly tripId: string }) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const wishes = useWishes(tripId);
  const arrange = useArrangeWish(tripId);
  // The wishes being changed and deleted, as they were then. Apart: a deletion leaves alone what is typed in the form.
  const [changing, setChanging] = useState<Wish>();
  const [deleting, setDeleting] = useState<Deletion>();
  const changeField = useRef<HTMLInputElement>(null);
  const returnToWish = useReturnToWish();

  const all = wishes.data ?? [];
  const destinations = all.filter((wish) => wish.kind === WishKind.DESTINATION);
  const destinationIds = new Set(destinations.map((destination) => destination.wishId));
  const attachedTo = (wishId: string) => all.filter((wish) => wish.destinationId === wishId);
  // A wish whose destination is not there shows in the main list rather than nowhere.
  const mainList = all.filter((wish) => !destinationIds.has(wish.destinationId));

  const startChange = (wish: Wish) => {
    if (changing === undefined) {
      setChanging(wish);
    } else {
      // One form at a time: the member saves or cancels the open one first, so that nothing typed is lost.
      changeField.current?.focus();
    }
  };

  const arrangeWish = (arrangement: WishArrangement) => {
    arrange.mutate(arrangement, {
      onSuccess: () => {
        // A wish that moves in its list keeps the button that was pressed, to press it again.
        if (arrangement.kind !== 'move') {
          returnToWish(arrangement.wishId);
        }
      },
    });
  };

  const rows = (list: readonly Wish[]) =>
    list.map((wish, position) => {
      const attached = wish.kind === WishKind.DESTINATION ? attachedTo(wish.wishId) : [];
      return (
        <WishRow
          key={wish.wishId}
          wish={wish}
          position={position}
          count={list.length}
          destinations={destinations}
          arranging={arrange.isPending}
          onArrange={arrangeWish}
          onChange={() => {
            startChange(wish);
          }}
          onDelete={() => {
            const index = all.indexOf(wish);
            setDeleting({ wish, neighbourId: (all[index + 1] ?? all[index - 1])?.wishId });
          }}
        >
          {attached.length > 0 && <ul className={mergeClasses(shared.list, styles.attached)}>{rows(attached)}</ul>}
        </WishRow>
      );
    });

  return (
    <section className={styles.section} aria-label={l10n.getString('wishes-title')}>
      <Title2 as="h2">{l10n.getString('wishes-title')}</Title2>
      <Body1>{l10n.getString('wishes-intro')}</Body1>
      {/* A later success clears the failure of a move, which would otherwise stay above the list. */}
      <AddWishForm tripId={tripId} onAdded={arrange.reset} />
      {changing !== undefined && (
        <ChangeWishForm
          wish={changing}
          destinationId={all.find((wish) => wish.wishId === changing.wishId)?.destinationId ?? ''}
          attached={attachedTo(changing.wishId)}
          textField={changeField}
          onSaved={() => {
            setChanging(undefined);
            returnToWish(changing.wishId);
            arrange.reset();
          }}
          onCancel={() => {
            setChanging(undefined);
            returnToWish(changing.wishId);
          }}
        />
      )}
      {wishes.isPending && <Spinner label={l10n.getString('trips-loading')} />}
      {wishes.isError && <LoadFailure error={wishes.error} onRetry={() => void wishes.refetch()} />}
      {arrange.isError && (
        <div className={styles.failure}>
          <FailureBar error={arrange.error} />
        </div>
      )}
      {wishes.data?.length === 0 && <Body1>{l10n.getString('wishes-none')}</Body1>}
      {all.length > 0 && <ul className={shared.list}>{rows(mainList)}</ul>}
      {deleting !== undefined && (
        <DeleteWishDialog
          wish={deleting.wish}
          attached={attachedTo(deleting.wish.wishId)}
          onDeleted={() => {
            setDeleting(undefined);
            // Its form, if it is the open one, has nothing left to save.
            setChanging((open) => (open?.wishId === deleting.wish.wishId ? undefined : open));
            returnToWish(deleting.neighbourId);
            arrange.reset();
          }}
          onCancel={() => {
            setDeleting(undefined);
            returnToWish(deleting.wish.wishId);
          }}
        />
      )}
    </section>
  );
}
