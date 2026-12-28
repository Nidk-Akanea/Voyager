// Opens the maps and searches places, on the group server (proto/voyager/maps/v1/maps.proto).
import { useMutation, useQuery } from '@tanstack/react-query';

import { useAppContext } from '../../app/appContext';

const MINUTE_MS = 60 * 1000;
/** Each time it is asked, the server asks the provider, and counts it. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whether there is a map, and whom to name on it. A refusal says why there is none: it is not asked again by itself. */
export function useMap() {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: ['maps'],
    queryFn: ({ signal }) => clients.maps.getMap({}, { signal }),
    // Without the names the provider asks to show, such as after a failure of its own, they are asked for again soon.
    staleTime: ({ state }) => (state.data?.notices.length === 0 ? MINUTE_MS : DAY_MS),
    gcTime: DAY_MS,
    retry: false,
  });
}

/** Searches a place by its name. Its answer goes with the screen: the provider does not allow to keep it. */
export function useSearchPlaces() {
  const { clients, locale } = useAppContext();
  return useMutation({
    mutationFn: async (text: string) => (await clients.maps.searchPlaces({ text, language: locale })).places,
    gcTime: 0,
  });
}
