// A group server in memory for the tests of the trip screens: it keeps the trips and the travelers of one user, and
// refuses as the real one does (trips.proto), for the few rules the screens show. Fictitious people only.
import { create } from '@bufbuild/protobuf';
import { vi, type Mock } from 'vitest';

import {
  AvatarFormat,
  Backdrop,
  Code,
  ConnectError,
  GetMyAccountResponseSchema,
  GetTripResponseSchema,
  ListTripsResponseSchema,
  TravelerSchema,
  TravelerSummarySchema,
  TripSchema,
  type CalendarDate,
  type Traveler,
  type TravelerDetails,
  type TravelerSummary,
  type Trip,
  type TripFileVolume,
  type VoyagerClients,
} from '@voyager/grpc-client';

import type { OpenedTrips, SaveAttachment } from '../../../app/appContext';
import type { WindowClosing } from '../../../app/closeGuard';
import { fakeMaps, type FakeMaps } from '../../maps/testing/fakeMaps';
import { fakePictures, type StoredPicture } from './fakePictures';
import { fakeWishes, type StoredWish } from './fakeWishes';
import { refusal } from './refusal';

export { refusal } from './refusal';

export const GROUP_ID = '0190a0a0-0000-7000-8000-000000000001';
export const ACCOUNT_NAME = 'Traveler A';

export interface StoredTraveler {
  id: string;
  isProfile: boolean;
  isMine: boolean;
  name: string;
  nickname: string;
  birthDate?: CalendarDate;
  description: string;
  avatar?: Uint8Array;
}

export interface StoredTrip {
  id: string;
  name: string;
  createdByMe: boolean;
  /** 60 unless the test says otherwise, as for a new trip. */
  agreementThreshold?: number;
  /** The sea at 60 % unless the test says otherwise, as for a new trip. */
  ambience?: { backdrop: Backdrop; pictureId?: string; presence: number };
  /** From the oldest. */
  pictures?: StoredPicture[];
  travelerIds: string[];
}

/**
 * What the fake server holds, that tests fill and read; the next failure it gives, whatever the call; and whether it
 * loses the answer of the next call, which it still does (UNAVAILABLE after the work, as a proxy that gave up waiting).
 */
export interface FakeTripsServer {
  readonly travelers: StoredTraveler[];
  readonly trips: StoredTrip[];
  /** How many wishes await the opinion of the user, by trip; none unless the test says so. */
  readonly awaitedOpinions: Record<string, number>;
  /** How many members the group has. */
  memberCount: number;
  /** What the files of any trip weigh; nothing said unless the test does. */
  fileVolume?: TripFileVolume;
  /** From the oldest. */
  readonly wishes: StoredWish[];
  readonly maps: FakeMaps;
  nextFailure?: ConnectError;
  loseNextAnswer?: boolean;
  readonly clients: VoyagerClients;
  /** The identifiers of the trips opened on the computer, the last one first. */
  openedTripIds: string[];
  /** Keeps them, as the desktop app does. */
  readonly openedTrips: OpenedTrips;
  /** Saves an attached file on the computer, as the desktop app does. */
  readonly saveAttachment: Mock<SaveAttachment>;
  /** The closing of the window, as the desktop app holds it. */
  readonly windowClosing: FakeWindowClosing;
}

function travelerMessage(traveler: StoredTraveler): Traveler {
  return create(TravelerSchema, {
    travelerId: traveler.id,
    isProfile: traveler.isProfile,
    isMine: traveler.isMine,
    name: traveler.name,
    nickname: traveler.nickname,
    birthDate: traveler.birthDate,
    description: traveler.description,
    avatarFormat: traveler.avatar === undefined ? AvatarFormat.UNSPECIFIED : AvatarFormat.PNG,
  });
}

function summaryMessage(traveler: StoredTraveler): TravelerSummary {
  const { travelerId, name, nickname, avatarFormat } = travelerMessage(traveler);
  return create(TravelerSummarySchema, { travelerId, name, nickname, avatarFormat });
}

function thresholdOf(trip: StoredTrip): number {
  return trip.agreementThreshold ?? 60;
}

function tripMessage(trip: StoredTrip): Trip {
  return create(TripSchema, {
    tripId: trip.id,
    groupId: GROUP_ID,
    name: trip.name,
    createdByMe: trip.createdByMe,
    agreementThreshold: thresholdOf(trip),
    ambience: trip.ambience ?? { backdrop: Backdrop.SEA, presence: 60 },
    travelerIds: [...trip.travelerIds],
  });
}

/** The window, which a test closes with `request`. */
export interface FakeWindowClosing extends WindowClosing {
  readonly setUnsavedChanges: Mock<WindowClosing['setUnsavedChanges']>;
  readonly close: Mock<WindowClosing['close']>;
  readonly request: () => void;
}

function fakeWindowClosing(): FakeWindowClosing {
  const listeners = new Set<() => void>();
  return {
    setUnsavedChanges: vi.fn<WindowClosing['setUnsavedChanges']>(),
    onCloseRequest: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    close: vi.fn<WindowClosing['close']>(),
    request: () => {
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

/** Creates a fake server, empty unless the test fills it. */
export function fakeTripsServer(): FakeTripsServer {
  const server: FakeTripsServer = {
    travelers: [],
    trips: [],
    awaitedOpinions: {},
    memberCount: 5,
    wishes: [],
    maps: fakeMaps(),
    clients: undefined as unknown as VoyagerClients,
    openedTripIds: [],
    openedTrips: {
      list: () => Promise.resolve(server.openedTripIds),
      markOpened: (tripId) => {
        server.openedTripIds = [tripId, ...server.openedTripIds.filter((other) => other !== tripId)];
        return Promise.resolve();
      },
    },
    saveAttachment: vi.fn<SaveAttachment>().mockResolvedValue('saved'),
    windowClosing: fakeWindowClosing(),
  };

  // Every call first gives the failure the test asked for, once.
  const answer = <A, T>(handle: (request: A) => T) =>
    vi.fn((request: A) => {
      const failure = server.nextFailure;
      if (failure !== undefined) {
        server.nextFailure = undefined;
        return Promise.reject(failure);
      }
      try {
        const result = handle(request);
        if (server.loseNextAnswer === true) {
          server.loseNextAnswer = false;
          return Promise.reject(new ConnectError('The answer was lost.', Code.Unavailable));
        }
        return Promise.resolve(result);
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
    });

  const checkName = (name: string) => {
    if (name.trim() === '') {
      throw refusal(Code.InvalidArgument, 'NAME_REQUIRED');
    }
    return name.trim();
  };
  const fromDetails = (details: TravelerDetails | undefined) => ({
    name: checkName(details?.name ?? ''),
    nickname: details?.nickname.trim() ?? '',
    birthDate: details?.birthDate,
    description: details?.description.trim() ?? '',
  });
  const findTraveler = (id: string) => {
    const traveler = server.travelers.find((candidate) => candidate.id === id);
    if (traveler === undefined) {
      throw refusal(Code.NotFound, 'TRAVELER_NOT_FOUND');
    }
    return traveler;
  };
  const findTrip = (id: string) => {
    const trip = server.trips.find((candidate) => candidate.id === id);
    if (trip === undefined) {
      throw refusal(Code.NotFound, 'TRIP_NOT_FOUND');
    }
    return trip;
  };
  const declare = (isProfile: boolean, id: string, details: TravelerDetails | undefined, avatar?: Uint8Array) => {
    const values = fromDetails(details);
    // A creation sent again: the same content answers as the first time, another content is refused (ADR-0018).
    const existing = server.travelers.find((candidate) => candidate.id === id);
    if (existing !== undefined) {
      if (existing.name !== values.name || existing.isProfile !== isProfile) {
        throw refusal(Code.AlreadyExists, 'ID_ALREADY_USED');
      }
      return travelerMessage(existing);
    }
    const traveler: StoredTraveler = { id, isProfile, isMine: true, ...values, avatar };
    server.travelers.push(traveler);
    return travelerMessage(traveler);
  };

  const groupOf = (tripId: string) => ({
    members: server.memberCount,
    threshold: thresholdOf(findTrip(tripId)),
  });
  const wishes = fakeWishes(server.wishes, answer, groupOf, () => server.fileVolume);
  const clients = {
    accounts: {
      getMyAccount: answer(() =>
        create(GetMyAccountResponseSchema, {
          accountId: 'account-a',
          displayName: ACCOUNT_NAME,
          groups: [{ groupId: GROUP_ID }],
        }),
      ),
    },
    travelers: {
      createMyProfile: answer((request: { travelerId: string; details?: TravelerDetails; avatar?: Uint8Array }) => ({
        traveler: declare(true, request.travelerId, request.details, request.avatar),
      })),
      declareTraveler: answer((request: { travelerId: string; details?: TravelerDetails; avatar?: Uint8Array }) => ({
        traveler: declare(false, request.travelerId, request.details, request.avatar),
      })),
      listMyTravelers: answer(() => ({
        travelers: server.travelers.filter((traveler) => traveler.isMine).map(travelerMessage),
      })),
      updateTraveler: answer(
        (request: {
          travelerId: string;
          details?: TravelerDetails;
          avatarChange:
            { case: 'newAvatar'; value: Uint8Array } | { case: 'removeAvatar'; value: boolean } | { case: undefined };
        }) => {
          const traveler = findTraveler(request.travelerId);
          Object.assign(traveler, fromDetails(request.details));
          if (request.avatarChange.case === 'newAvatar') {
            traveler.avatar = request.avatarChange.value;
          } else if (request.avatarChange.case === 'removeAvatar') {
            traveler.avatar = undefined;
          }
          return { traveler: travelerMessage(traveler) };
        },
      ),
      deleteTraveler: answer((request: { travelerId: string }) => {
        const traveler = findTraveler(request.travelerId);
        if (traveler.isProfile) {
          throw refusal(Code.PermissionDenied, 'PROFILE_CANNOT_BE_DELETED');
        }
        server.travelers.splice(server.travelers.indexOf(traveler), 1);
        for (const trip of server.trips) {
          trip.travelerIds = trip.travelerIds.filter((id) => id !== traveler.id);
        }
        return {};
      }),
      listTripsOfTraveler: answer((request: { travelerId: string }) => ({
        trips: server.trips.filter((trip) => trip.travelerIds.includes(request.travelerId)).map(tripMessage),
      })),
      getTravelerAvatar: answer((request: { travelerId: string }) => {
        const avatar = findTraveler(request.travelerId).avatar;
        if (avatar === undefined) {
          throw refusal(Code.NotFound, 'AVATAR_NOT_FOUND');
        }
        return { content: avatar, format: AvatarFormat.PNG };
      }),
    },
    tripPictures: fakePictures(
      findTrip,
      answer,
      () => server.fileVolume,
      ({ tripId, pictureId }) => {
        const trip = findTrip(tripId);
        if (trip.ambience?.pictureId === pictureId) {
          trip.ambience = { ...trip.ambience, pictureId: '' };
        }
        return tripMessage(trip);
      },
    ),
    trips: {
      createTrip: answer((request: { tripId: string; name: string; backdrop: Backdrop }) => {
        const existing = server.trips.find((candidate) => candidate.id === request.tripId);
        if (existing !== undefined) {
          if (existing.name !== request.name.trim()) {
            throw refusal(Code.AlreadyExists, 'ID_ALREADY_USED');
          }
          return { trip: tripMessage(existing) };
        }
        const profile = server.travelers.find((traveler) => traveler.isProfile && traveler.isMine);
        const trip: StoredTrip = {
          id: request.tripId,
          name: checkName(request.name),
          createdByMe: true,
          ambience: { backdrop: request.backdrop, presence: 60 },
          travelerIds: profile === undefined ? [] : [profile.id],
        };
        server.trips.push(trip);
        return { trip: tripMessage(trip) };
      }),
      listTrips: answer(() => {
        const inATrip = new Set(server.trips.flatMap((trip) => trip.travelerIds));
        return create(ListTripsResponseSchema, {
          trips: server.trips.map(tripMessage),
          travelers: server.travelers.filter(({ id }) => inATrip.has(id)).map(summaryMessage),
          awaitedOpinions: server.awaitedOpinions,
        });
      }),
      getTrip: answer((request: { tripId: string }) => {
        const trip = findTrip(request.tripId);
        return create(GetTripResponseSchema, {
          trip: tripMessage(trip),
          travelers: trip.travelerIds.map((id) => travelerMessage(findTraveler(id))),
        });
      }),
      renameTrip: answer((request: { tripId: string; name: string }) => {
        const trip = findTrip(request.tripId);
        trip.name = checkName(request.name);
        return { trip: tripMessage(trip) };
      }),
      changeAgreementThreshold: answer((request: { tripId: string; agreementThreshold: number }) => {
        const trip = findTrip(request.tripId);
        if (request.agreementThreshold < 1 || request.agreementThreshold > 100) {
          throw refusal(Code.InvalidArgument, 'AGREEMENT_THRESHOLD_OUT_OF_RANGE');
        }
        trip.agreementThreshold = request.agreementThreshold;
        return { trip: tripMessage(trip) };
      }),
      changeTripAmbience: answer(
        (request: { tripId: string; ambience: { backdrop: Backdrop; pictureId: string; presence: number } }) => {
          const trip = findTrip(request.tripId);
          const { pictureId } = request.ambience;
          if (pictureId !== '' && trip.pictures?.some(({ id }) => id === pictureId) !== true) {
            throw refusal(Code.NotFound, 'PICTURE_NOT_FOUND');
          }
          trip.ambience = { ...request.ambience };
          return { trip: tripMessage(trip) };
        },
      ),
      deleteTrip: answer((request: { tripId: string }) => {
        const trip = findTrip(request.tripId);
        if (!trip.createdByMe) {
          throw refusal(Code.PermissionDenied, 'NOT_THE_CREATOR');
        }
        server.trips.splice(server.trips.indexOf(trip), 1);
        const kept = server.wishes.filter((wish) => wish.tripId !== trip.id);
        server.wishes.splice(0, server.wishes.length, ...kept);
        return {};
      }),
      addTravelerToTrip: answer((request: { tripId: string; travelerId: string }) => {
        const trip = findTrip(request.tripId);
        findTraveler(request.travelerId);
        if (!trip.travelerIds.includes(request.travelerId)) {
          trip.travelerIds.push(request.travelerId);
        }
        return { trip: tripMessage(trip) };
      }),
      removeTravelerFromTrip: answer((request: { tripId: string; travelerId: string }) => {
        const trip = findTrip(request.tripId);
        trip.travelerIds = trip.travelerIds.filter((id) => id !== request.travelerId);
        return { trip: tripMessage(trip) };
      }),
    },
    maps: server.maps.service,
    wishes: wishes.service,
    wishBoard: wishes.board,
    wishAttachments: wishes.attachments,
    wishImages: wishes.images,
    wishLinks: wishes.links,
    wishQuestions: wishes.questions,
    diagnostics: { getServiceInfo: () => new Promise(() => undefined) },
    pluginHost: {
      listPlugins: () => Promise.resolve({ plugins: [] }),
      getDiagnosticFacts: () => Promise.resolve({ sources: [] }),
    },
  };
  Object.assign(server, { clients: clients as unknown as VoyagerClients });
  return server;
}

/** The profile of the user, already created. */
export function withProfile(server: FakeTripsServer): StoredTraveler {
  const profile: StoredTraveler = {
    id: '0190a0a0-0000-7000-8000-0000000000a1',
    isProfile: true,
    isMine: true,
    name: ACCOUNT_NAME,
    nickname: '',
    description: '',
  };
  server.travelers.push(profile);
  return profile;
}
