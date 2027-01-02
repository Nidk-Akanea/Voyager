// The image of a wish on its card: the first of its images, loaded when the card comes close to the screen (spec
// docs/specs/projet-page-du-voyage.md, "Les cartes", rule 3, and "Cas limites").
import { useState, type RefObject } from 'react';

import type { Wish, WishImageSize } from '@voyager/grpc-client';

import { useIsNearScreen } from './useIsNearScreen';
import { useImageContent } from './wishImagesApi';

export interface WishPicture {
  /** Undefined without an image, and as long as it is not there. */
  readonly url: string | undefined;
  /** The card shows as that of a wish without an image: it has none, or it cannot be read or drawn. */
  readonly isMissing: boolean;
  /** To call when the image cannot be drawn. */
  readonly onError: () => void;
}

/** With the ref of the element that shows it. */
export function useWishPicture<T extends Element>(
  wish: Wish,
  size: WishImageSize,
): readonly [ref: RefObject<T | null>, picture: WishPicture] {
  const [ref, isNear] = useIsNearScreen<T>();
  const image = wish.images[0];
  const content = useImageContent(wish.tripId, wish.wishId, isNear ? image : undefined, size);
  const [brokenUrl, setBrokenUrl] = useState<string>();
  const isBroken = content.isError || (content.data !== undefined && content.data === brokenUrl);
  const isMissing = image === undefined || isBroken;
  const picture = {
    url: isMissing ? undefined : content.data,
    isMissing,
    onError: () => {
      setBrokenUrl(content.data);
    },
  };
  return [ref, picture];
}
