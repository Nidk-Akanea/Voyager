// Changes the links of the wishes of a trip, on the server (proto/voyager/trips/v1/wish_links.proto). They are read with
// the board (wishesApi.ts), again after each change.
import type { WishLink } from '@voyager/grpc-client';

import { useWishChange } from './wishesApi';

/** What the form of a link holds, as typed. */
export interface LinkValues {
  readonly address: string;
  readonly name: string;
}

/** What a member does with the links of a wish. */
export type LinkChange = { readonly wishId: string; readonly linkId: string } & (
  { readonly kind: 'add' | 'correct'; readonly values: LinkValues } | { readonly kind: 'remove' }
);

/** What a member is about to change: they correct the link, or are asked whether to remove it. */
export interface LinkDraft {
  readonly kind: 'correct' | 'remove';
  readonly link: WishLink;
}

/** Adds, corrects or removes. */
export function useChangeLink(tripId: string) {
  return useWishChange(tripId, ({ wishLinks }, change: LinkChange): Promise<unknown> => {
    const { wishId, linkId } = change;
    switch (change.kind) {
      case 'add':
        return wishLinks.addWishLink({ wishId, linkId, ...change.values });
      case 'correct':
        return wishLinks.correctWishLink({ wishId, linkId, ...change.values });
      case 'remove':
        return wishLinks.removeWishLink({ wishId, linkId });
    }
  });
}
