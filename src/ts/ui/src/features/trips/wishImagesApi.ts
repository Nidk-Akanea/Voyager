// Adds, describes, removes and reads the images of the wishes of a trip, on the server
// (proto/voyager/trips/v1/wish_images.proto). What is known of them is read with the board (wishesApi.ts), again after each
// change; their content is asked for one by one, and kept in memory only (ADR-0023).
import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { WishImage, WishImageSize } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { dataUrl } from './dataUrl';
import { isImageNotFound } from './failures';
import type { PreparedImage } from './prepareImage';
import { useWishChange, wishesKey } from './wishesApi';

/** What a member does with an image already added. */
export type ImageChange = { readonly wishId: string; readonly imageId: string } & (
  { readonly kind: 'caption'; readonly caption: string } | { readonly kind: 'remove' }
);

/** What a member is about to change: they write the caption, or are asked whether to remove the image. */
export type ImageDraft = ImageChange['kind'];

/** An image to add, with the identifier the app made for it. */
export interface NewImage {
  readonly wishId: string;
  readonly imageId: string;
  readonly prepared: PreparedImage;
  /** Gives up the sending. */
  readonly signal: AbortSignal;
}

/** Adds an image after those the wish has. */
export function useAddImage(tripId: string) {
  return useWishChange(tripId, ({ wishImages }, { wishId, imageId, prepared, signal }: NewImage) =>
    wishImages.addWishImage({ wishId, imageId, ...prepared }, { signal }),
  );
}

/** Changes the caption of an image, or removes it for good. */
export function useChangeImage(tripId: string) {
  return useWishChange(tripId, ({ wishImages }, change: ImageChange): Promise<unknown> => {
    const { wishId, imageId } = change;
    return change.kind === 'caption'
      ? wishImages.captionWishImage({ wishId, imageId, caption: change.caption })
      : wishImages.removeWishImage({ wishId, imageId });
  });
}

/** The content of an image, as an address an `<img>` shows. It never changes: it is read once. */
export function useImageContent(tripId: string, wishId: string, { imageId }: WishImage, size: WishImageSize) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['wish-images', imageId, size],
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      try {
        const { content } = await clients.wishImages.getWishImage({ wishId, imageId, size }, { signal });
        return dataUrl(content, 'image/webp');
      } catch (error) {
        // Removed by another member: the board, read again, no longer has it.
        if (isImageNotFound(error)) {
          void queryClient.invalidateQueries({ queryKey: wishesKey(tripId) });
        }
        throw error;
      }
    },
  });
}
