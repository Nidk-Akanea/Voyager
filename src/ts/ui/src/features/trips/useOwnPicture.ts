// The image of the user's own for a trip they are creating: reduced as soon as they choose it, to show it behind the
// window, and kept on this computer until the trip exists.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import type { BackdropImage } from '../../app/ambience/ambienceContext';
import { dataUrl } from './dataUrl';
import { newId } from './newId';
import { reduceChosenFile, WEBP, type OwnPicture } from './tripPicturesApi';

export interface ShownOwnPicture extends OwnPicture {
  /** For the window: the same object from one rendering to the next. */
  readonly image: BackdropImage;
  readonly thumbnailUrl: string;
}

export function useOwnPicture(onReady: () => void) {
  const [picture, setPicture] = useState<ShownOwnPicture>();
  const preparation = useMutation({
    mutationFn: async (file: File): Promise<ShownOwnPicture> => {
      const pictureId = newId();
      const prepared = await reduceChosenFile(file);
      return {
        pictureId,
        prepared,
        image: { id: pictureId, url: dataUrl(prepared.image, WEBP) },
        thumbnailUrl: dataUrl(prepared.thumbnail, WEBP),
      };
    },
  });
  return {
    picture,
    isPreparing: preparation.isPending,
    error: preparation.error,
    pick: (file: File) => {
      preparation.mutate(file, {
        onSuccess: (ready) => {
          setPicture(ready);
          onReady();
        },
      });
    },
    /** Another image is chosen: one still being reduced no longer takes its place, and a refusal no longer matters. */
    giveUp: preparation.reset,
  };
}
