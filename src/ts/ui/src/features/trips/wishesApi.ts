// Reads and changes the wishes of a trip and their board on the server (proto/voyager/trips/v1/wishes.proto and
// wish_board.proto). A change may touch other wishes than the one it names: the board is read again after each.
import { create } from '@bufbuild/protobuf';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  WishDetailsSchema,
  type FormattedText,
  type VoyagerClients,
  type WishDuration,
  type WishKind,
  type WishOpinionLevel,
  type WishPeriod,
  type WishStatus,
} from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { TRIPS_KEY, type Creation } from './api';
import { isTripNotFound } from './failures';

/** What the form of a wish holds, as typed. */
export interface WishDraft {
  readonly text: string;
  readonly kind: WishKind;
}

/** What the form of an opinion holds, as typed. */
export interface OpinionDraft {
  readonly level: WishOpinionLevel;
  readonly comment: string;
}

/** What changes where a wish is shown. */
export type WishArrangement =
  /** Another column. `confirmed`: the user knows what speaks against it. */
  | { readonly kind: 'status'; readonly wishId: string; readonly status: WishStatus; readonly confirmed: boolean }
  | { readonly kind: 'attach'; readonly wishId: string; readonly destinationId: string }
  | { readonly kind: 'detach'; readonly wishId: string };

/** What the screens read about the wishes of a trip. */
export function wishesKey(tripId: string) {
  return ['wishes', tripId] as const;
}

/** The board of a trip: its columns, with their wishes, in the order they are shown, and what their files weigh. */
export function useWishBoard(tripId: string) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: wishesKey(tripId),
    queryFn: async ({ signal }) => {
      try {
        return await clients.wishBoard.getWishBoard({ tripId }, { signal });
      } catch (error) {
        // Deleted by another member: the screen of the trip reads it again, and says so.
        if (isTripNotFound(error)) {
          void queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
        }
        throw error;
      }
    },
  });
}

/**
 * A change to the wishes of a trip, which reads the board again. Once done, it stays pending until it is read: the
 * member then sees its effect. After a failure, it says so at once, and the board follows: the change may have been
 * done all the same (a lost answer).
 * @param options.isHeavy What is sent weighs a lot, such as a file: it is not kept in memory once the change is done.
 */
export function useWishChange<T>(
  tripId: string,
  change: (clients: VoyagerClients, value: T) => Promise<unknown>,
  { isHeavy = false }: { readonly isHeavy?: boolean } = {},
) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (value: T) => change(clients, value),
    gcTime: isHeavy ? 0 : undefined,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: wishesKey(tripId) }),
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: wishesKey(tripId) });
    },
  });
}

/** Notes a new wish in the trip. */
export function useAddWish(tripId: string) {
  return useWishChange(tripId, ({ wishes }, { id, value }: Creation<WishDraft>) =>
    wishes.addWish({ wishId: id, tripId, details: create(WishDetailsSchema, value) }),
  );
}

/** Changes the text and the type of a wish; the last change wins. */
export function useUpdateWish(tripId: string) {
  return useWishChange(tripId, ({ wishes }, { wishId, draft }: { wishId: string; draft: WishDraft }) =>
    wishes.updateWish({ wishId, details: create(WishDetailsSchema, draft) }),
  );
}

/** Gives a wish the position written in `coordinates`, as `47.5622, -2.8371`; removes the one it has without them. */
export function useChangePosition(tripId: string) {
  return useWishChange(
    tripId,
    ({ wishes }, { wishId, coordinates }: { wishId: string; coordinates: string | undefined }): Promise<unknown> =>
      coordinates === undefined
        ? wishes.removeWishPosition({ wishId })
        : wishes.giveWishPosition({ wishId, coordinates }),
  );
}

/** Changes the note of a wish, unless another member changed it since the user read it: `readVersion` says which one. */
export function useChangeNote(tripId: string) {
  return useWishChange(
    tripId,
    ({ wishes }, change: { wishId: string; note: FormattedText; readVersion: number }): Promise<unknown> =>
      wishes.changeWishNote(change),
  );
}

/** Changes the period and the duration of a wish, both of them: undefined removes one. The last change wins. */
export function useChangeTiming(tripId: string) {
  return useWishChange(
    tripId,
    (
      { wishes },
      timing: { wishId: string; period: WishPeriod | undefined; duration: WishDuration | undefined },
    ): Promise<unknown> => wishes.changeWishTiming(timing),
  );
}

/** Changes the threshold of agreement of the trip, in percent; the board says which wishes it makes ready. */
export function useChangeAgreementThreshold(tripId: string) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (agreementThreshold: number) => clients.trips.changeAgreementThreshold({ tripId, agreementThreshold }),
    // The trip first: the form then shows the threshold it holds. The board follows.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRIPS_KEY }),
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: wishesKey(tripId) });
    },
  });
}

/** Moves a wish to another column, attaches it to a destination, or detaches it. */
export function useArrangeWish(tripId: string) {
  return useWishChange(tripId, ({ wishes, wishBoard }, arrangement: WishArrangement): Promise<unknown> => {
    switch (arrangement.kind) {
      case 'status':
        return wishBoard.changeWishStatus({
          wishId: arrangement.wishId,
          status: arrangement.status,
          confirmed: arrangement.confirmed,
        });
      case 'attach':
        return wishes.attachWish({ wishId: arrangement.wishId, destinationId: arrangement.destinationId });
      case 'detach':
        return wishes.detachWish({ wishId: arrangement.wishId });
    }
  });
}

/** Gives the opinion of the user on a wish, in place of the one they had; withdraws it without an opinion. */
export function useChangeMyOpinion(tripId: string) {
  return useWishChange(
    tripId,
    ({ wishBoard }, { wishId, opinion }: { wishId: string; opinion: OpinionDraft | undefined }): Promise<unknown> =>
      opinion === undefined
        ? wishBoard.withdrawWishOpinion({ wishId })
        : wishBoard.giveWishOpinion({ wishId, level: opinion.level, comment: opinion.comment }),
  );
}

/**
 * Deletes a wish for good, with all the group added to it, the opinions and the questions of the members; the wishes
 * attached to a deleted destination stay.
 */
export function useDeleteWish(tripId: string) {
  return useWishChange(tripId, ({ wishes }, wishId: string) => wishes.deleteWish({ wishId }));
}
