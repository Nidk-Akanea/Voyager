// The image of a trip on the home: always in full, however little of it the pages of the trip show (spec
// docs/specs/projet-accueil.md, "L'accueil", rule 4).
import { useState } from 'react';

import { Backdrop, WishImageSize, type Trip } from '@voyager/grpc-client';

import { collectionImage } from '../../app/ambience/backdropCollection';
import { useTripPictureContent } from './tripPicturesApi';

const SEA_URL = collectionImage(Backdrop.SEA)?.url;

export interface PosterImage {
  /** Undefined while a picture of the group is on its way. */
  readonly url: string | undefined;
  /** To call when the image cannot be drawn: the sea then takes its place, as when it cannot be read. */
  readonly onError: () => void;
}

export function usePosterImage({ tripId, ambience }: Trip): PosterImage {
  const pictureId = ambience?.pictureId ?? '';
  const picture = useTripPictureContent(tripId, pictureId, WishImageSize.FULL);
  const [brokenUrl, setBrokenUrl] = useState<string>();

  // An image of a newer version of Voyager is not in the collection of this one.
  const ofCollection = collectionImage(ambience?.backdrop ?? Backdrop.SEA)?.url ?? SEA_URL;
  const ofGroup = picture.isPending ? undefined : (picture.data ?? SEA_URL);
  const url = pictureId === '' ? ofCollection : ofGroup;
  return {
    url: url !== undefined && url === brokenUrl ? SEA_URL : url,
    onError: () => {
      setBrokenUrl(url);
    },
  };
}
