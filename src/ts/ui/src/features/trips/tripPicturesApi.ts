// Reads and changes the pictures the group adds to a trip, on the server (proto/voyager/trips/v1/trip_pictures.proto). Their
// content is kept in memory only (ADR-0023).
import { create } from '@bufbuild/protobuf';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { TripPictureSchema, WishImageSize, type ListTripPicturesResponse, type Trip } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { showChangedTrip, TRIPS_KEY, useRefresh } from './api';
import { dataUrl } from './dataUrl';
import { FileNotReadableError, isPictureNotFound } from './failures';
import { pictureChoice } from './pictureChoice';
import { ImageRefusedError, prepareImage, type PreparedImage } from './prepareImage';
import { wishesKey } from './wishesApi';

export const WEBP = 'image/webp';

// Read again with the trips, after any change of them.
function picturesKey(tripId: string) {
  return [...TRIPS_KEY, 'pictures', tripId] as const;
}

// Apart from them: a content never changes.
function contentKey(pictureId: string, size: WishImageSize) {
  return ['trip-pictures', pictureId, size] as const;
}

/** The list of the pictures, and the wishes, whose board says how much room the files of the trip take. */
function readFilesAgain(queryClient: QueryClient, tripId: string): void {
  void queryClient.invalidateQueries({ queryKey: picturesKey(tripId) });
  void queryClient.invalidateQueries({ queryKey: wishesKey(tripId) });
}

/** The pictures of a trip, from the oldest, and how much room the files of the trip take. */
export function useTripPictures(tripId: string) {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: picturesKey(tripId),
    queryFn: ({ signal }) => clients.tripPictures.listTripPictures({ tripId }, { signal }),
  });
}

/** The content of a picture, as an address an `<img>` shows; nothing is read for an empty identifier. */
export function useTripPictureContent(tripId: string, pictureId: string, size: WishImageSize) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: contentKey(pictureId, size),
    enabled: pictureId !== '',
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      try {
        const { content } = await clients.tripPictures.getTripPicture({ tripId, pictureId, size }, { signal });
        return dataUrl(content, WEBP);
      } catch (error) {
        // Removed by another member: neither the trip nor its list, read again, still has it.
        if (isPictureNotFound(error)) {
          void queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
        }
        throw error;
      }
    },
  });
}

/** An image the user chose, and the identifier it keeps from one attempt to the next: the server adds it once. */
export interface ChosenPicture {
  readonly pictureId: string;
  readonly file: Blob;
}

/**
 * Reduces an image the user chose.
 * @throws ImageRefusedError when the file cannot become an image.
 * @throws FileNotReadableError when it can no longer be read: moved, or on a disk that is gone.
 */
export async function reduceChosenFile(file: Blob): Promise<PreparedImage> {
  try {
    return await prepareImage(file);
  } catch (error) {
    throw error instanceof ImageRefusedError ? error : new FileNotReadableError();
  }
}

/** Gives an image, once reduced, to a trip, for the whole group; the same identifier is added once. */
function useSendPicture() {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  return async (tripId: string, pictureId: string, prepared: PreparedImage) => {
    await clients.tripPictures.addTripPicture({ tripId, pictureId, ...prepared });
    // Already here: no need to ask the server for them.
    queryClient.setQueryData(contentKey(pictureId, WishImageSize.FULL), dataUrl(prepared.image, WEBP));
    queryClient.setQueryData(contentKey(pictureId, WishImageSize.THUMBNAIL), dataUrl(prepared.thumbnail, WEBP));
    queryClient.setQueryData<ListTripPicturesResponse>(
      picturesKey(tripId),
      (known) =>
        known && {
          ...known,
          pictures: [
            ...known.pictures.filter((picture) => picture.pictureId !== pictureId),
            create(TripPictureSchema, { pictureId }),
          ],
        },
    );
  };
}

/** Reduces an image the user chose and adds it to the trip, for the whole group. */
export function useAddTripPicture(tripId: string) {
  const queryClient = useQueryClient();
  const send = useSendPicture();
  return useMutation({
    mutationFn: async ({ pictureId, file }: ChosenPicture) => {
      await send(tripId, pictureId, await reduceChosenFile(file));
    },
    onSettled: () => {
      readFilesAgain(queryClient, tripId);
    },
  });
}

/** An image the user chose for a trip that does not exist yet: reduced, and still only on this computer. */
export interface OwnPicture {
  readonly pictureId: string;
  readonly prepared: PreparedImage;
}

/** Puts an image of the user behind the trip they just created; gives the trip as it then is. Can be tried again. */
export function useSetFirstPicture() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  const send = useSendPicture();
  return useMutation({
    mutationFn: async ({ trip, picture }: { readonly trip: Trip; readonly picture: OwnPicture }) => {
      await send(trip.tripId, picture.pictureId, picture.prepared);
      const changed = await clients.trips.changeTripAmbience({
        tripId: trip.tripId,
        ambience: { ...pictureChoice(picture.pictureId), presence: trip.ambience?.presence },
      });
      return changed.trip ?? trip;
    },
    onSettled: refresh,
  });
}

/** Removes a picture for good; if it was behind the trip, the trip goes back to the sea. */
export function useRemoveTripPicture(tripId: string) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (pictureId: string) => clients.tripPictures.removeTripPicture({ tripId, pictureId }),
    onSuccess: ({ trip }, pictureId) => {
      showChangedTrip(queryClient, tripId, trip);
      queryClient.setQueryData<ListTripPicturesResponse>(
        picturesKey(tripId),
        (known) => known && { ...known, pictures: known.pictures.filter((picture) => picture.pictureId !== pictureId) },
      );
    },
    onSettled: () => {
      refresh();
      readFilesAgain(queryClient, tripId);
    },
  });
}
