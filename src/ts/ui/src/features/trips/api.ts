// Reads and changes the trips and the travelers on the server (proto/voyager/trips/v1/trips.proto), and the account of
// the user (proto/voyager/accounts/v1/accounts.proto). Nothing is kept on the computer: the screens show what the server
// says when they read it (spec of the trip and its travelers, "Partout").
import { create } from '@bufbuild/protobuf';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import {
  AvatarFormat,
  TravelerDetailsSchema,
  type Backdrop,
  type GetTripResponse,
  type Traveler,
  type TravelerDetails,
  type TravelerSummary,
  type Trip,
} from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import type { AmbienceChoice } from './ambienceChoice';
import { fromInputValue } from './calendarDate';
import { dataUrl } from './dataUrl';

/**
 * The largest avatar the server accepts. Must match Avatar.MAXIMUM_BYTES in src/dotnet/Voyager.Core/Trips/Avatar.cs:
 * the app checks it first, so that a too large image never travels.
 */
export const MAXIMUM_AVATAR_BYTES = 2 * 1024 * 1024;

const ACCOUNT_KEY = ['accounts', 'mine'] as const;
const TRAVELERS_KEY = ['travelers'] as const;
const MY_TRAVELERS_KEY = [...TRAVELERS_KEY, 'mine'] as const;
const TRIPS_OF_TRAVELER_KEY = [...TRAVELERS_KEY, 'trips-of'] as const;
const AVATAR_KEY = [...TRAVELERS_KEY, 'avatar'] as const;
/** Everything the screens read about the trips. */
export const TRIPS_KEY = ['trips'] as const;

/** What a traveler form holds: the texts as typed, and what to do with the avatar. */
export interface TravelerDraft {
  readonly name: string;
  readonly nickname: string;
  /** As a date field gives it (`YYYY-MM-DD`), empty without a date. */
  readonly birthDate: string;
  readonly description: string;
  readonly avatar: AvatarChange;
}

/** Keep the avatar, replace it with an image the user chose, or remove it. */
export type AvatarChange =
  { readonly kind: 'keep' } | { readonly kind: 'replace'; readonly content: Uint8Array } | { readonly kind: 'remove' };

/** What is enough to draw a traveler: in full, or as the home knows them. */
export type DrawnTraveler = Traveler | TravelerSummary;

/** What the screens show of a traveler: their nickname when they have one, their name otherwise. */
export function shownName(traveler: DrawnTraveler): string {
  return traveler.nickname === '' ? traveler.name : traveler.nickname;
}

function detailsOf(draft: TravelerDraft): TravelerDetails {
  return create(TravelerDetailsSchema, {
    name: draft.name,
    nickname: draft.nickname,
    birthDate: fromInputValue(draft.birthDate),
    description: draft.description,
  });
}

/** The request that creates a traveler (a profile or a declared traveler) with the identifier the app made for it. */
function newTravelerOf({ id, value }: Creation<TravelerDraft>) {
  return {
    travelerId: id,
    details: detailsOf(value),
    avatar: value.avatar.kind === 'replace' ? value.avatar.content : undefined,
  };
}

/** What an update does with the avatar: the `oneof avatar_change` of UpdateTravelerRequest. */
function avatarChangeOf(avatar: AvatarChange) {
  switch (avatar.kind) {
    case 'replace':
      return { case: 'newAvatar', value: avatar.content } as const;
    case 'remove':
      return { case: 'removeAvatar', value: true } as const;
    case 'keep':
      return { case: undefined };
  }
}

/**
 * Reads again the lists of the trips and the travelers once something changed, or may have: a call that failed may
 * still have been done (a lost answer), so the screens read the server again after a failure too. Not awaited: what the
 * user was doing closes at once, and the screens follow when the server has answered. The avatars are not read again
 * here (see {@link useAvatar}).
 */
export function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: MY_TRAVELERS_KEY });
    void queryClient.invalidateQueries({ queryKey: TRIPS_OF_TRAVELER_KEY });
    void queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
  };
}

/** Who the user is on this server, and their groups. */
export function useMyAccount() {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: ACCOUNT_KEY,
    queryFn: ({ signal }) => clients.accounts.getMyAccount({}, { signal }),
  });
}

/** The travelers of the user, profile included, in the order they were declared. */
export function useMyTravelers() {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: MY_TRAVELERS_KEY,
    queryFn: async ({ signal }) => (await clients.travelers.listMyTravelers({}, { signal })).travelers,
  });
}

/**
 * The image of a traveler who has one, as an address an `<img>` shows. An image weighs up to 2 MB: it is read once, and
 * again when the user changes it or its format changes. A new image of the same format put by another member shows at
 * the next start: the contract does not yet say when an avatar changed (backlog, "Avatars et performance").
 */
export function useAvatar(traveler: DrawnTraveler) {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: [...AVATAR_KEY, traveler.travelerId, traveler.avatarFormat],
    enabled: traveler.avatarFormat !== AvatarFormat.UNSPECIFIED,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const avatar = await clients.travelers.getTravelerAvatar({ travelerId: traveler.travelerId }, { signal });
      const mediaType = MEDIA_TYPES.get(avatar.format);
      return mediaType === undefined ? undefined : dataUrl(avatar.content, mediaType);
    },
  });
}

const MEDIA_TYPES: ReadonlyMap<AvatarFormat, string> = new Map([
  [AvatarFormat.PNG, 'image/png'],
  [AvatarFormat.JPEG, 'image/jpeg'],
  [AvatarFormat.WEBP, 'image/webp'],
]);

/** The trips a traveler of the user is in, for the warning before deleting it. */
export function useTripsOfTraveler(travelerId: string) {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: [...TRIPS_OF_TRAVELER_KEY, travelerId],
    queryFn: async ({ signal }) => (await clients.travelers.listTripsOfTraveler({ travelerId }, { signal })).trips,
  });
}

/** The trips of a group, in the order they were created, with what the home shows of each. */
export function useTrips(groupId: string) {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: [...TRIPS_KEY, 'of-group', groupId],
    queryFn: ({ signal }) => clients.trips.listTrips({ groupId }, { signal }),
  });
}

function tripKey(tripId: string) {
  return [...TRIPS_KEY, 'one', tripId] as const;
}

/** A trip, with its travelers in full. */
export function useTrip(tripId: string) {
  const { clients } = useAppContext();
  return useQuery({
    queryKey: tripKey(tripId),
    queryFn: ({ signal }) => clients.trips.getTrip({ tripId }, { signal }),
  });
}

/** A creation names the identifier the app made for it, the same each time the user sends it again. */
export interface Creation<T> {
  readonly id: string;
  readonly value: T;
}

/** Creates the profile of the user on the server (spec, the traveler, rule 4). */
export function useCreateProfile() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (creation: Creation<TravelerDraft>) => clients.travelers.createMyProfile(newTravelerOf(creation)),
    onSettled: refresh,
  });
}

/** Declares a person the user travels with; gives the traveler as the server saved them. */
export function useDeclareTraveler() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (creation: Creation<TravelerDraft>) =>
      (await clients.travelers.declareTraveler(newTravelerOf(creation))).traveler,
    onSettled: refresh,
  });
}

/** Changes a traveler of the user, avatar included; the avatar is read again when it changed. */
export function useUpdateTraveler() {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ travelerId, draft }: { travelerId: string; draft: TravelerDraft }) =>
      clients.travelers.updateTraveler({
        travelerId,
        details: detailsOf(draft),
        avatarChange: avatarChangeOf(draft.avatar),
      }),
    onSettled: (_data, _error, { travelerId, draft }) => {
      refresh();
      if (draft.avatar.kind !== 'keep') {
        void queryClient.invalidateQueries({ queryKey: [...AVATAR_KEY, travelerId] });
      }
    },
  });
}

/** Deletes a traveler of the user for good, which takes them out of every trip; never the profile. */
export function useDeleteTraveler() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (travelerId: string) => clients.travelers.deleteTraveler({ travelerId }),
    onSettled: refresh,
  });
}

/** Creates a trip in a group, with the user as its creator and first traveler. */
export function useCreateTrip() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, value }: Creation<{ groupId: string; name: string; backdrop: Backdrop }>) =>
      clients.trips.createTrip({ tripId: id, ...value }),
    onSettled: refresh,
  });
}

/** Renames a trip; the last change wins. */
export function useRenameTrip() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ tripId, name }: { tripId: string; name: string }) => clients.trips.renameTrip({ tripId, name }),
    onSettled: refresh,
  });
}

/**
 * Shows a trip as the server just gave it. At once: reading it again takes a moment, during which the image of before would
 * come back.
 */
export function showChangedTrip(queryClient: QueryClient, tripId: string, trip: Trip | undefined): void {
  queryClient.setQueryData<GetTripResponse>(tripKey(tripId), (known) => known && { ...known, trip });
}

/** Changes the image behind a trip and how visible it is, for the whole group; the last change wins. */
export function useChangeTripAmbience(tripId: string) {
  const { clients } = useAppContext();
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ backdrop, pictureId, presence }: AmbienceChoice) =>
      clients.trips.changeTripAmbience({ tripId, ambience: { backdrop, pictureId, presence } }),
    onSuccess: ({ trip }) => {
      showChangedTrip(queryClient, tripId, trip);
    },
    onSettled: refresh,
  });
}

/** Deletes a trip for good; only its creator may. */
export function useDeleteTrip() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (tripId: string) => clients.trips.deleteTrip({ tripId }),
    onSettled: refresh,
  });
}

/** Adds a traveler of the user to a trip. */
export function useAddTravelerToTrip() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ tripId, travelerId }: { tripId: string; travelerId: string }) =>
      clients.trips.addTravelerToTrip({ tripId, travelerId }),
    onSettled: refresh,
  });
}

/**
 * Declares a new traveler, then adds them to a trip: two calls, made one after the other even when the user leaves the
 * screen in between. Sent again, both answer as the first time.
 */
export function useDeclareTravelerInTrip() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, value }: Creation<{ tripId: string; draft: TravelerDraft }>) => {
      await clients.travelers.declareTraveler(newTravelerOf({ id, value: value.draft }));
      return clients.trips.addTravelerToTrip({ tripId: value.tripId, travelerId: id });
    },
    onSettled: refresh,
  });
}

/** Takes a traveler out of a trip, whoever owns them; the traveler is not deleted. */
export function useRemoveTravelerFromTrip() {
  const { clients } = useAppContext();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ tripId, travelerId }: { tripId: string; travelerId: string }) =>
      clients.trips.removeTravelerFromTrip({ tripId, travelerId }),
    onSettled: refresh,
  });
}
