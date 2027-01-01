// Reads the content of the images of the wishes, on the server (proto/voyager/trips/v1/wish_images.proto): one by one, and
// kept in memory only (ADR-0023). What is known of them is read with the board (wishesApi.ts), and changed with the page of
// the wish (saveWish.ts).
import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { WishImage, WishImageSize } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { dataUrl } from './dataUrl';
import { isImageNotFound } from './failures';
import { wishesKey } from './wishesApi';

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
