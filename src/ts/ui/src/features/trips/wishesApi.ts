// Reads and changes the wishes of a trip on the server (proto/voyager/trips/v1/wishes.proto; spec
// docs/specs/projet-envies.md). A change may move other wishes than the one it names: the list is read again after each.
import { create } from '@bufbuild/protobuf';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { WishDetailsSchema, type VoyagerClients, type WishKind } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { TRIPS_KEY, type Creation } from './api';
import { isTripNotFound } from './failures';

/** What the form of a wish holds, as typed. */
export interface WishDraft {
  readonly text: string;
  readonly note: string;
  readonly kind: WishKind;
}

/** What changes where a wish is shown. */
export type WishArrangement =
  /** Another place in its own list, from 0. */
  | { readonly kind: 'move'; readonly wishId: string; readonly position: number }
  | { readonly kind: 'attach'; readonly wishId: string; readonly destinationId: string }
  | { readonly kind: 'detach'; readonly wishId: string };

function wishesKey(tripId: string) {
  return ['wishes', tripId] as const;
}

/** The wishes of a trip in the order they are shown: each destination is followed by the wishes attached to it. */
export function useWishes(tripId: string) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: wishesKey(tripId),
    queryFn: async ({ signal }) => {
      try {
        return (await clients.wishes.listWishes({ tripId }, { signal })).wishes;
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
 * A change to the wishes of a trip, which reads them again. Once done, it stays pending until they are read: the places
 * the next change names are then those of the new list. After a failure, it says so at once, and the list follows: the
 * change may have been done all the same (a lost answer).
 */
function useWishChange<T>(tripId: string, change: (wishes: VoyagerClients['wishes'], value: T) => Promise<unknown>) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (value: T) => change(clients.wishes, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: wishesKey(tripId) }),
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: wishesKey(tripId) });
    },
  });
}

/** Notes a wish at the end of the list of the trip. */
export function useAddWish(tripId: string) {
  return useWishChange(tripId, (wishes, { id, value }: Creation<WishDraft>) =>
    wishes.addWish({ wishId: id, tripId, details: create(WishDetailsSchema, value) }),
  );
}

/** Changes the text, the note and the type of a wish; the last change wins. */
export function useUpdateWish(tripId: string) {
  return useWishChange(tripId, (wishes, { wishId, draft }: { wishId: string; draft: WishDraft }) =>
    wishes.updateWish({ wishId, details: create(WishDetailsSchema, draft) }),
  );
}

/** Moves a wish, or attaches it to a destination, or detaches it: one at a time, so that each sees the list as it is. */
export function useArrangeWish(tripId: string) {
  return useWishChange(tripId, (wishes, arrangement: WishArrangement): Promise<unknown> => {
    switch (arrangement.kind) {
      case 'move':
        return wishes.moveWish({ wishId: arrangement.wishId, position: arrangement.position });
      case 'attach':
        return wishes.attachWish({ wishId: arrangement.wishId, destinationId: arrangement.destinationId });
      case 'detach':
        return wishes.detachWish({ wishId: arrangement.wishId });
    }
  });
}

/** Deletes a wish for good; the wishes attached to a deleted destination stay. */
export function useDeleteWish(tripId: string) {
  return useWishChange(tripId, (wishes, wishId: string) => wishes.deleteWish({ wishId }));
}
