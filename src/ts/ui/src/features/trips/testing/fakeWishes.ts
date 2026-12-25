// The wish service of the fake group server: it orders, attaches and refuses as the real one does (wishes.proto), for
// the few rules the screens show.
import { create } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';

import { Code, WishKind, WishSchema, type Wish, type WishDetails } from '@voyager/grpc-client';

import { refusal } from './refusal';

const MAXIMUM_TEXT_LENGTH = 200;

export interface StoredWish {
  id: string;
  tripId: string;
  text: string;
  note: string;
  kind: WishKind;
  /** Empty for a wish of the main list. */
  destinationId: string;
  notedByMe: boolean;
  /** Empty for a former member. */
  authorName: string;
  notedAt: Date;
}

/** A wish the user noted in a trip, not classed yet unless the test says otherwise. */
export function storedWish(id: string, tripId: string, text: string, values: Partial<StoredWish> = {}): StoredWish {
  return {
    id,
    tripId,
    text,
    note: '',
    kind: WishKind.UNSPECIFIED,
    destinationId: '',
    notedByMe: true,
    authorName: 'Traveler A',
    notedAt: new Date('2026-12-20T12:00:00Z'),
    ...values,
  };
}

function canBeAttached(wish: StoredWish): boolean {
  return wish.kind === WishKind.THEME || wish.kind === WishKind.ACTIVITY;
}

function wishMessage(wish: StoredWish): Wish {
  const { id, notedAt, ...values } = wish;
  return create(WishSchema, { ...values, wishId: id, notedAt: timestampFromDate(notedAt) });
}

/**
 * The calls of the wish service.
 * @param wishes What the server holds, in order.
 * @param answer Wraps each call, to give the failure a test asked for.
 * @param checkTrip Refuses a trip that does not exist.
 */
export function fakeWishes(
  wishes: StoredWish[],
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
  checkTrip: (tripId: string) => void,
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
    return { text, note: details?.note.trim() ?? '', kind: details?.kind ?? WishKind.UNSPECIFIED };
  };
  const listOf = (tripId: string, destinationId: string) =>
    wishes.filter((wish) => wish.tripId === tripId && wish.destinationId === destinationId);
  // At the end of the list of a destination, or of the main list.
  const putLast = (wish: StoredWish, destinationId: string) => {
    wishes.splice(wishes.indexOf(wish), 1);
    wish.destinationId = destinationId;
    wishes.push(wish);
  };
  const detachAllFrom = (destination: StoredWish) => {
    for (const attached of listOf(destination.tripId, destination.id)) {
      putLast(attached, '');
    }
  };

  return {
    addWish: answer((request: { wishId: string; tripId: string; details?: WishDetails }) => {
      checkTrip(request.tripId);
      const values = valuesOf(request.details);
      const existing = wishes.find((candidate) => candidate.id === request.wishId);
      if (existing !== undefined) {
        if (existing.text !== values.text || existing.note !== values.note || existing.kind !== values.kind) {
          throw refusal(Code.AlreadyExists, 'ID_ALREADY_USED');
        }
        return { wish: wishMessage(existing) };
      }
      const wish = storedWish(request.wishId, request.tripId, values.text, values);
      wishes.push(wish);
      return { wish: wishMessage(wish) };
    }),
    listWishes: answer((request: { tripId: string }) => {
      checkTrip(request.tripId);
      return {
        wishes: listOf(request.tripId, '')
          .flatMap((wish) => [wish, ...listOf(request.tripId, wish.id)])
          .map(wishMessage),
      };
    }),
    updateWish: answer((request: { wishId: string; details?: WishDetails }) => {
      const wish = find(request.wishId);
      Object.assign(wish, valuesOf(request.details));
      if (wish.kind !== WishKind.DESTINATION) {
        detachAllFrom(wish);
      }
      if (wish.destinationId !== '' && !canBeAttached(wish)) {
        putLast(wish, '');
      }
      return { wish: wishMessage(wish) };
    }),
    moveWish: answer((request: { wishId: string; position: number }) => {
      const wish = find(request.wishId);
      const others = listOf(wish.tripId, wish.destinationId).filter((other) => other !== wish);
      const next = others[request.position];
      wishes.splice(wishes.indexOf(wish), 1);
      wishes.splice(next === undefined ? wishes.length : wishes.indexOf(next), 0, wish);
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
      if (wish.destinationId !== request.destinationId) {
        putLast(wish, request.destinationId);
      }
      return {};
    }),
    detachWish: answer((request: { wishId: string }) => {
      const wish = find(request.wishId);
      if (wish.destinationId !== '') {
        putLast(wish, '');
      }
      return {};
    }),
    deleteWish: answer((request: { wishId: string }) => {
      const wish = find(request.wishId);
      detachAllFrom(wish);
      wishes.splice(wishes.indexOf(wish), 1);
      return {};
    }),
  };
}
