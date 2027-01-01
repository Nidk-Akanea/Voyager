// The ambience of a trip as the contract gives it (trips.proto, TripAmbience), and the image of it the window shows.
import { useMemo } from 'react';

import { Backdrop, WishImageSize, type TripAmbience } from '@voyager/grpc-client';

import type { Ambience } from '../../app/ambience/ambienceContext';
import { collectionImage } from '../../app/ambience/backdropCollection';
import { useTripPictureContent } from './tripPicturesApi';

/** What is chosen: an image of the collection, or a picture of the group, and how visible it is. */
export type AmbienceChoice = Pick<TripAmbience, 'backdrop' | 'pictureId' | 'presence'>;

/** An image of the collection. */
export function collectionChoice(backdrop: Backdrop): Omit<AmbienceChoice, 'presence'> {
  return { backdrop, pictureId: '' };
}

/** A picture of the group; the server then decides on the image of the collection that replaces it, if it is removed. */
export function pictureChoice(pictureId: string): Omit<AmbienceChoice, 'presence'> {
  return { backdrop: Backdrop.UNSPECIFIED, pictureId };
}

export function isSameChoice(one: AmbienceChoice, other: AmbienceChoice | undefined): boolean {
  const isSameImage = one.pictureId === other?.pictureId && (one.pictureId !== '' || one.backdrop === other.backdrop);
  return isSameImage && one.presence === other.presence;
}

/** The ambience for the window, once the picture of the group is read; undefined without a choice. */
export function useShownAmbience(tripId: string, choice: AmbienceChoice | undefined): Ambience | undefined {
  const { backdrop, pictureId = '', presence } = choice ?? {};
  const { data: url, isPending } = useTripPictureContent(tripId, pictureId, WishImageSize.FULL);
  // The same object from one rendering to the next, as the window asks.
  const image = useMemo(() => {
    if (pictureId === '') {
      return backdrop === undefined ? undefined : collectionImage(backdrop);
    }
    if (url !== undefined) {
      return { id: pictureId, url };
    }
    return isPending ? 'loading' : undefined;
  }, [backdrop, pictureId, url, isPending]);
  return presence === undefined ? undefined : { image, presence };
}
