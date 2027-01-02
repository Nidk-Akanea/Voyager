// The wish services of the fake group server: they order, attach and refuse as the real ones do (wishes.proto and
// wish_board.proto), for the few rules the screens show.
import { create, equals } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';

import {
  Code,
  FormattedBlockKind,
  FormattedRunSchema,
  FormattedTextSchema,
  MemberAgreementSchema,
  WishColumnSchema,
  WishConcernKind,
  WishConcernSchema,
  WishDurationKind,
  WishKind,
  WishOpinionLevel,
  WishOpinionSchema,
  WishSchema,
  WishStatus,
  type FormattedText,
  type TripFileVolume,
  type Wish,
  type WishDetails,
  type WishDuration,
  type WishPeriod,
  type WishTiming,
} from '@voyager/grpc-client';

import type { MapPoint } from '../../maps/mapPoint';
import { attachmentMessage, fakeAttachments, type StoredAttachment } from './fakeAttachments';
import { fakeImages, imageMessage, type StoredImage } from './fakeImages';
import { fakeLinks, linkMessage, type StoredLink } from './fakeLinks';
import { fakeQuestions, nameOf, questionMessage, type StoredQuestion } from './fakeQuestions';
import { merge, mergeMessages } from './merge';
import { refusal } from './refusal';

const MAXIMUM_TEXT_LENGTH = 200;
const MAXIMUM_NOTE_LENGTH = 5000;
const MAXIMUM_MUST_HAVES = 3;
// The columns, and where their wishes can go.
const NEXT_STATUSES: ReadonlyMap<WishStatus, readonly WishStatus[]> = new Map([
  [WishStatus.NEW, [WishStatus.TO_WORK_ON]],
  [WishStatus.TO_WORK_ON, [WishStatus.SELECTED, WishStatus.REJECTED]],
  [WishStatus.SELECTED, [WishStatus.TO_WORK_ON]],
  [WishStatus.REJECTED, [WishStatus.TO_WORK_ON]],
]);

/** The opinion of a member: the user, unless it names another one. */
export interface StoredOpinion {
  /** Empty for the user. */
  readonly member: string;
  readonly level: WishOpinionLevel;
  readonly comment: string;
}

export interface StoredWish {
  id: string;
  tripId: string;
  text: string;
  note?: FormattedText;
  noteVersion: number;
  kind: WishKind;
  /** Empty for a wish attached to none. */
  destinationId: string;
  notedByMe: boolean;
  /** Empty for a former member. */
  authorName: string;
  notedAt: Date;
  status: WishStatus;
  opinions: StoredOpinion[];
  /** The open ones first, as the server gives them. */
  questions: StoredQuestion[];
  links: StoredLink[];
  images: StoredImage[];
  attachments: StoredAttachment[];
  position?: MapPoint;
  period?: WishPeriod;
  duration?: WishDuration;
}

export function opinion(level: WishOpinionLevel, member = '', comment = ''): StoredOpinion {
  return { level, member, comment };
}

/** A wish the user noted in a trip, not classed yet unless the test says otherwise. */
export function storedWish(id: string, tripId: string, text: string, values: Partial<StoredWish> = {}): StoredWish {
  return {
    id,
    tripId,
    text,
    noteVersion: 0,
    kind: WishKind.UNSPECIFIED,
    destinationId: '',
    notedByMe: true,
    authorName: 'Traveler A',
    notedAt: new Date('2026-12-20T12:00:00Z'),
    status: WishStatus.NEW,
    opinions: [],
    questions: [],
    links: [],
    images: [],
    attachments: [],
    ...values,
  };
}

/** A note of one paragraph for each line, without formatting. */
export function noteOf(...lines: readonly string[]): FormattedText {
  return create(FormattedTextSchema, {
    blocks: lines.map((text) => ({
      kind: FormattedBlockKind.PARAGRAPH,
      runs: text === '' ? [] : [create(FormattedRunSchema, { text })],
    })),
  });
}

function plainTextOf(note: FormattedText | undefined): string {
  return (note?.blocks ?? []).map(({ runs }) => runs.map(({ text }) => text).join('')).join('\n');
}

function canHavePosition({ kind }: StoredWish): boolean {
  return [WishKind.DESTINATION, WishKind.ACTIVITY, WishKind.LODGING].includes(kind);
}

/** A few of the pairs the server reads. */
function readCoordinates(text: string): MapPoint {
  if (text.trim() === '') {
    throw refusal(Code.InvalidArgument, 'COORDINATES_REQUIRED');
  }
  const [, latitude, longitude] = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text) ?? [];
  if (latitude === undefined || longitude === undefined) {
    throw refusal(Code.InvalidArgument, 'COORDINATES_MALFORMED');
  }
  const point = { latitude: Number(latitude), longitude: Number(longitude) };
  if (Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) {
    throw refusal(Code.InvalidArgument, 'COORDINATES_OUT_OF_RANGE');
  }
  return point;
}

function canBeAttached(wish: StoredWish): boolean {
  return wish.kind !== WishKind.UNSPECIFIED && wish.kind !== WishKind.DESTINATION;
}

/** The group of a trip: how many members it has, and the part of them who must agree with a wish, in percent. */
export interface FakeGroup {
  readonly members: number;
  readonly threshold: number;
}

function agreementOf({ opinions }: StoredWish, { members, threshold }: FakeGroup) {
  const agreeingMembers = opinions.filter(({ level }) => level >= WishOpinionLevel.FINE_BY_ME).length;
  const byMember = [...opinions]
    .sort((one, other) => other.level - one.level)
    .map(({ member, level }) => ({
      isMe: member === '',
      memberName: nameOf(member),
      agrees: level >= WishOpinionLevel.FINE_BY_ME,
    }));
  // Those who did not say: the server knows the names of some only.
  const isMeMissing = !byMember.some(({ isMe }) => isMe) && byMember.length < members;
  const silent = Array.from({ length: Math.max(0, members - byMember.length) }, (_, index) => {
    const isMe = isMeMissing && index === 0;
    return { isMe, memberName: isMe ? nameOf('') : '', agrees: false };
  });
  return {
    agreeingMembers,
    members,
    threshold,
    isReached: agreeingMembers * 100 >= threshold * members,
    byMember: [...byMember, ...silent].map((member) => create(MemberAgreementSchema, member)),
  };
}

function isReadyToSelect(wish: StoredWish, group: FakeGroup): boolean {
  return (
    wish.status === WishStatus.TO_WORK_ON &&
    wish.kind !== WishKind.UNSPECIFIED &&
    concernsOf(wish).length === 0 &&
    agreementOf(wish, group).isReached
  );
}

// Only the board says how far the group agrees: it gives the group.
function wishMessage(wish: StoredWish, group?: FakeGroup): Wish {
  const { id, notedAt, note, opinions, questions, links, images, attachments, ...values } = wish;
  return create(WishSchema, {
    ...values,
    wishId: id,
    notedAt: timestampFromDate(notedAt),
    note: plainTextOf(note),
    formattedNote: note,
    score: scoreOf(wish),
    opinions: [...opinions]
      .sort((one, other) => other.level - one.level)
      .map(({ member, level, comment }) =>
        create(WishOpinionSchema, { level, comment, givenByMe: member === '', memberName: member || 'Traveler A' }),
      ),
    questions: questions.map(questionMessage),
    links: links.map(linkMessage),
    images: images.map(imageMessage),
    attachments: attachments.map(attachmentMessage),
    concerns: concernsOf(wish),
    ...(group !== undefined && {
      agreement: agreementOf(wish, group),
      isReadyToSelect: isReadyToSelect(wish, group),
    }),
  });
}

function concernsOf({ questions, opinions }: StoredWish) {
  return [
    ...questions
      .filter(({ isOpen }) => isOpen)
      .map(({ author, text }) => ({ kind: WishConcernKind.QUESTION, member: author, text })),
    ...opinions
      .filter(({ level }) => level === WishOpinionLevel.YES_BUT)
      .map(({ member, comment }) => ({ kind: WishConcernKind.CONDITION, member, text: comment })),
  ].map(({ kind, member, text }) =>
    create(WishConcernSchema, { kind, text, raisedByMe: member === '', memberName: nameOf(member) }),
  );
}

// The levels follow one another, from the opinion worth no point.
function scoreOf(wish: StoredWish): number {
  return wish.opinions.reduce((total, { level }) => total + level - WishOpinionLevel.NOT_FOR_ME, 0);
}

function isMustHaveOfUser(wish: StoredWish): boolean {
  return wish.opinions.some(({ member, level }) => member === '' && level === WishOpinionLevel.MUST_HAVE);
}

function isMustHave(wish: StoredWish): boolean {
  return wish.opinions.some(({ level }) => level === WishOpinionLevel.MUST_HAVE);
}

/**
 * The calls of the wish service, of the board, of the questions, of the links, of the images and of the
 * attached files.
 * @param wishes What the server holds, from the oldest.
 * @param answer Wraps each call, to give the failure a test asked for.
 * @param groupOf Gives the group of a trip; refuses a trip that does not exist.
 * @param fileVolume Gives what the files of any trip weigh.
 */
export function fakeWishes(
  wishes: StoredWish[],
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
  groupOf: (tripId: string) => FakeGroup,
  fileVolume: () => TripFileVolume | undefined,
) {
  const find = (id: string, reason = 'WISH_NOT_FOUND') => {
    const wish = wishes.find((candidate) => candidate.id === id);
    if (wish === undefined) {
      throw refusal(Code.NotFound, reason);
    }
    return wish;
  };
  const valuesOf = (details: WishDetails | undefined) => {
    const text = details?.text.trim() ?? '';
    if (text === '') {
      throw refusal(Code.InvalidArgument, 'TEXT_REQUIRED');
    }
    if (text.length > MAXIMUM_TEXT_LENGTH) {
      throw refusal(Code.InvalidArgument, 'TEXT_TOO_LONG');
    }
    return { text, kind: details?.kind ?? WishKind.UNSPECIFIED };
  };
  const detachAllFrom = (destination: StoredWish) => {
    for (const attached of wishes.filter((wish) => wish.destinationId === destination.id)) {
      attached.destinationId = '';
    }
  };

  const service = {
    addWish: answer((request: { wishId: string; tripId: string; details?: WishDetails }) => {
      groupOf(request.tripId);
      const values = valuesOf(request.details);
      const existing = wishes.find((candidate) => candidate.id === request.wishId);
      if (existing !== undefined) {
        if (existing.text !== values.text || existing.kind !== values.kind) {
          throw refusal(Code.AlreadyExists, 'ID_ALREADY_USED');
        }
        return { wish: wishMessage(existing) };
      }
      const wish = storedWish(request.wishId, request.tripId, values.text, values);
      wishes.push(wish);
      return { wish: wishMessage(wish) };
    }),
    updateWish: answer((request: { wishId: string; details?: WishDetails; readDetails?: WishDetails }) => {
      const wish = find(request.wishId);
      const { text, kind } = valuesOf(request.details);
      const { readDetails: read } = request;
      wish.text = merge(wish.text, text, read?.text, 'TEXT_CHANGED');
      wish.kind = merge(wish.kind, kind, read?.kind, 'KIND_CHANGED');
      if (wish.kind !== WishKind.DESTINATION) {
        detachAllFrom(wish);
      }
      if (!canBeAttached(wish)) {
        wish.destinationId = '';
      }
      if (!canHavePosition(wish)) {
        wish.position = undefined;
      }
      if (wish.kind !== WishKind.TIME) {
        wish.period = undefined;
        wish.duration = undefined;
      }
      return { wish: wishMessage(wish) };
    }),
    changeWishNote: answer((request: { wishId: string; note?: FormattedText; readVersion: number }) => {
      const wish = find(request.wishId);
      const text = plainTextOf(request.note);
      if (text.length > MAXIMUM_NOTE_LENGTH) {
        throw refusal(Code.InvalidArgument, 'NOTE_TOO_LONG');
      }
      const note = text.trim() === '' ? undefined : request.note;
      if (!equals(FormattedTextSchema, note ?? noteOf(), wish.note ?? noteOf())) {
        if (request.readVersion !== wish.noteVersion) {
          throw refusal(Code.Aborted, 'NOTE_CHANGED');
        }
        wish.note = note;
        wish.noteVersion += 1;
      }
      return {};
    }),
    attachWish: answer((request: { wishId: string; destinationId: string }) => {
      const wish = find(request.wishId);
      if (find(request.destinationId, 'DESTINATION_NOT_FOUND').kind !== WishKind.DESTINATION) {
        throw refusal(Code.FailedPrecondition, 'NOT_A_DESTINATION');
      }
      if (!canBeAttached(wish)) {
        throw refusal(Code.FailedPrecondition, 'CANNOT_BE_ATTACHED');
      }
      wish.destinationId = request.destinationId;
      return {};
    }),
    detachWish: answer((request: { wishId: string }) => {
      find(request.wishId).destinationId = '';
      return {};
    }),
    giveWishPosition: answer((request: { wishId: string; coordinates: string; readCoordinates?: string }) => {
      const wish = find(request.wishId);
      const position = readCoordinates(request.coordinates);
      if (!canHavePosition(wish)) {
        throw refusal(Code.FailedPrecondition, 'CANNOT_HAVE_POSITION');
      }
      const read = request.readCoordinates;
      wish.position = mergeMessages(
        wish.position,
        position,
        read === undefined ? undefined : { value: read === '' ? undefined : readCoordinates(read) },
        'POSITION_CHANGED',
      );
      return {};
    }),
    removeWishPosition: answer((request: { wishId: string; readCoordinates?: string }) => {
      const wish = find(request.wishId);
      const read = request.readCoordinates;
      wish.position = mergeMessages(
        wish.position,
        undefined,
        read === undefined ? undefined : { value: read === '' ? undefined : readCoordinates(read) },
        'POSITION_CHANGED',
      );
      return {};
    }),
    changeWishTiming: answer(
      (request: { wishId: string; period?: WishPeriod; duration?: WishDuration; read?: WishTiming }) => {
        const wish = find(request.wishId);
        const { year } = request.period ?? {};
        if (year !== undefined && (year < 2000 || year > 2100)) {
          throw refusal(Code.InvalidArgument, 'YEAR_OUT_OF_RANGE');
        }
        const { kind, days = 0 } = request.duration ?? {};
        if (kind === WishDurationKind.DAYS && (days < 1 || days > 365)) {
          throw refusal(Code.InvalidArgument, 'DAYS_OUT_OF_RANGE');
        }
        if (wish.kind !== WishKind.TIME) {
          throw refusal(Code.FailedPrecondition, 'CANNOT_HAVE_TIMING');
        }
        const { read } = request;
        const readPeriod = read && { value: read.period };
        const readDuration = read && { value: read.duration };
        wish.period = mergeMessages(wish.period, request.period, readPeriod, 'PERIOD_CHANGED');
        wish.duration = mergeMessages(wish.duration, request.duration, readDuration, 'DURATION_CHANGED');
        return {};
      },
    ),
    deleteWish: answer((request: { wishId: string }) => {
      const wish = find(request.wishId);
      detachAllFrom(wish);
      wishes.splice(wishes.indexOf(wish), 1);
      return {};
    }),
  };

  const board = {
    getWishBoard: answer((request: { tripId: string }) => {
      const group = groupOf(request.tripId);
      const ofTrip = wishes.filter((wish) => wish.tripId === request.tripId);
      return {
        fileVolume: fileVolume(),
        columns: [...NEXT_STATUSES].map(([status, nextStatuses]) =>
          create(WishColumnSchema, {
            status,
            nextStatuses: [...nextStatuses],
            // For the same score, the sort keeps the oldest first.
            wishes: ofTrip
              .filter((wish) => wish.status === status)
              .sort((one, other) => scoreOf(other) - scoreOf(one))
              .map((wish) => wishMessage(wish, group)),
          }),
        ),
      };
    }),
    changeWishStatus: answer((request: { wishId: string; status: WishStatus; confirmed: boolean }) => {
      const wish = find(request.wishId);
      if (request.status !== wish.status && NEXT_STATUSES.get(wish.status)?.includes(request.status) !== true) {
        throw refusal(Code.FailedPrecondition, 'STATUS_CHANGE_NOT_ALLOWED');
      }
      const group = groupOf(wish.tripId);
      if (request.status !== wish.status && !request.confirmed) {
        if (request.status === WishStatus.SELECTED && !isReadyToSelect(wish, group)) {
          throw refusal(Code.FailedPrecondition, 'SELECTION_NOT_CONFIRMED');
        }
        if (request.status === WishStatus.REJECTED && (isMustHave(wish) || agreementOf(wish, group).isReached)) {
          throw refusal(Code.FailedPrecondition, 'REJECTION_NOT_CONFIRMED');
        }
      }
      wish.status = request.status;
      return {};
    }),
    giveWishOpinion: answer((request: { wishId: string; level: WishOpinionLevel; comment: string }) => {
      const wish = find(request.wishId);
      const { level } = request;
      const comment = request.comment.trim();
      if (level === WishOpinionLevel.UNSPECIFIED) {
        throw refusal(Code.InvalidArgument, 'OPINION_MALFORMED');
      }
      if (level === WishOpinionLevel.YES_BUT && comment === '') {
        throw refusal(Code.InvalidArgument, 'COMMENT_REQUIRED');
      }
      const mustHaves = wishes.filter(
        (other) =>
          other !== wish &&
          other.tripId === wish.tripId &&
          other.status !== WishStatus.REJECTED &&
          isMustHaveOfUser(other),
      );
      const isOneMore = wish.status !== WishStatus.REJECTED && !isMustHaveOfUser(wish);
      if (level === WishOpinionLevel.MUST_HAVE && isOneMore && mustHaves.length >= MAXIMUM_MUST_HAVES) {
        throw refusal(Code.FailedPrecondition, 'TOO_MANY_MUST_HAVES');
      }
      wish.opinions = [...wish.opinions.filter(({ member }) => member !== ''), opinion(level, '', comment)];
      return {};
    }),
    withdrawWishOpinion: answer((request: { wishId: string }) => {
      const wish = find(request.wishId);
      wish.opinions = wish.opinions.filter(({ member }) => member !== '');
      return {};
    }),
  };
  const findWish = (id: string) => find(id);
  return {
    service,
    board,
    questions: fakeQuestions(findWish, answer),
    links: fakeLinks(findWish, answer),
    images: fakeImages(findWish, answer),
    attachments: fakeAttachments(findWish, answer),
  };
}
