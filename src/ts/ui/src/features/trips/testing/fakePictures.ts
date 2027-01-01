// The pictures of the trips of the fake group server: added, listed, given and removed as the real one does
// (trip_pictures.proto), for the few rules the screens show.
import { create } from '@bufbuild/protobuf';

import {
  Code,
  ListTripPicturesResponseSchema,
  WishImageSize,
  type Trip,
  type TripFileVolume,
} from '@voyager/grpc-client';

import { refusal } from './refusal';

const MAXIMUM_PICTURES = 5;

export interface StoredPicture {
  readonly id: string;
  readonly image: Uint8Array;
  readonly thumbnail: Uint8Array;
}

interface IllustratedTrip {
  pictures?: StoredPicture[];
}

interface PictureRequest {
  readonly tripId: string;
  readonly pictureId: string;
}

/**
 * The calls of the service of the pictures.
 * @param findTrip Gives a trip, or refuses one that does not exist.
 * @param answer Wraps each call, to give the failure a test asked for.
 * @param fileVolume What the files of any trip weigh.
 * @param removed Takes the picture from behind the trip, and gives the trip as it is then.
 */
export function fakePictures(
  findTrip: (id: string) => IllustratedTrip,
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
  fileVolume: () => TripFileVolume | undefined,
  removed: (request: PictureRequest) => Trip,
) {
  const find = ({ tripId, pictureId }: PictureRequest) => {
    const found = findTrip(tripId).pictures?.find(({ id }) => id === pictureId);
    if (found === undefined) {
      throw refusal(Code.NotFound, 'PICTURE_NOT_FOUND');
    }
    return found;
  };

  return {
    addTripPicture: answer(({ tripId, pictureId, image, thumbnail }: PictureRequest & Omit<StoredPicture, 'id'>) => {
      const trip = findTrip(tripId);
      const present = trip.pictures ?? [];
      if (present.some(({ id }) => id === pictureId)) {
        return {};
      }
      if (present.length >= MAXIMUM_PICTURES) {
        throw refusal(Code.FailedPrecondition, 'TOO_MANY_PICTURES');
      }
      trip.pictures = [...present, { id: pictureId, image, thumbnail }];
      return {};
    }),
    listTripPictures: answer(({ tripId }: { readonly tripId: string }) =>
      create(ListTripPicturesResponseSchema, {
        pictures: (findTrip(tripId).pictures ?? []).map(({ id }) => ({ pictureId: id })),
        fileVolume: fileVolume(),
      }),
    ),
    getTripPicture: answer((request: PictureRequest & { readonly size: WishImageSize }) => {
      const found = find(request);
      return { content: request.size === WishImageSize.THUMBNAIL ? found.thumbnail : found.image };
    }),
    removeTripPicture: answer((request: PictureRequest) => {
      const found = find(request);
      const trip = findTrip(request.tripId);
      trip.pictures = trip.pictures?.filter((other) => other !== found);
      return { trip: removed(request) };
    }),
  };
}
