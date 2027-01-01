// The order of the posters: the trips the user opened on this computer, the last one first (spec
// docs/specs/projet-accueil.md, "L'affiche", rule 4).
import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { Trip } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';

const OPENED_TRIPS_KEY = ['opened-trips'] as const;

/** The identifiers of the trips opened on this computer, the last one first; undefined while they are read. */
export function useOpenedTrips(): readonly string[] | undefined {
  const { openedTrips } = useAppContext();
  const { data, isError } = useQuery({
    queryKey: OPENED_TRIPS_KEY,
    queryFn: () => openedTrips?.list() ?? [],
    staleTime: Infinity,
  });
  // The order is a comfort: without it, the trips show all the same.
  return isError ? [] : data;
}

/** Keeps that a trip was just opened. */
export function useMarkTripOpened(): (tripId: string) => void {
  const { openedTrips } = useAppContext();
  const queryClient = useQueryClient();
  return (tripId) => {
    queryClient.setQueryData<readonly string[]>(OPENED_TRIPS_KEY, (known = []) => [
      tripId,
      ...known.filter((other) => other !== tripId),
    ]);
    openedTrips?.markOpened(tripId).catch((error: unknown) => {
      console.warn(
        'The desktop app did not keep that a trip was opened:',
        error instanceof Error ? error.message : error,
      );
    });
  };
}

/** The trips never opened first, from the newest to the oldest; then the others, from the last one opened. */
export function inOrderOfOpening(trips: readonly Trip[], opened: readonly string[]): readonly Trip[] {
  // The server gives the oldest first. A trip never opened has the place -1: before all the others.
  const place = (trip: Trip) => opened.indexOf(trip.tripId);
  return trips.toReversed().sort((one, other) => place(one) - place(other));
}
