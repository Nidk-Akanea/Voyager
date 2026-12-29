// What an image is called, for the user and for a screen reader.
import { useLocalization } from '@fluent/react';

import type { WishImage } from '@voyager/grpc-client';

/** Gives the caption of an image, or else its place among the images of the wish, such as « Image 2 sur 5 ». */
export function useImageName(): (image: WishImage, images: readonly WishImage[]) => string {
  const { l10n } = useLocalization();
  return (image, images) => {
    if (image.caption !== '') {
      return image.caption;
    }
    const index = images.findIndex(({ imageId }) => imageId === image.imageId);
    return l10n.getString('wishes-image-place', { index: index + 1, count: images.length });
  };
}
