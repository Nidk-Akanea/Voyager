// The links of the wishes of the fake group server: added, corrected, removed and refused as the real one does
// (wish_links.proto), for the few rules the screens show.
import { create } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';

import { Code, WishLinkSchema, type WishLink } from '@voyager/grpc-client';

import { nameOf } from './fakeQuestions';
import { checkRead, merge } from './merge';
import { refusal } from './refusal';

const MAXIMUM_LINKS = 10;

export interface StoredLink {
  readonly id: string;
  /** Empty for the user. */
  readonly author: string;
  address: string;
  name: string;
}

/** A link of the user, unless the test says otherwise. */
export function linkOf(id: string, address: string, values: Partial<StoredLink> = {}): StoredLink {
  return { id, author: '', address, name: '', ...values };
}

export function linkMessage({ id, author, address, name }: StoredLink): WishLink {
  return create(WishLinkSchema, {
    linkId: id,
    address,
    name,
    site: new URL(address).hostname,
    addedByMe: author === '',
    authorName: nameOf(author),
    addedAt: timestampFromDate(new Date('2026-12-28T12:00:00Z')),
  });
}

/** A wish, as far as its links are concerned. */
interface LinkedWish {
  links: StoredLink[];
}

interface LinkRequest {
  readonly wishId: string;
  readonly linkId: string;
}

interface LinkValues {
  readonly address: string;
  readonly name: string;
}

type LinkValuesRequest = LinkRequest & LinkValues;

/**
 * The calls of the service of the links.
 * @param findWish Gives a wish, or refuses one that does not exist.
 * @param answer Wraps each call, to give the failure a test asked for.
 */
export function fakeLinks(
  findWish: (id: string) => LinkedWish,
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
) {
  const find = ({ wishId, linkId }: LinkRequest) => {
    const found = findWish(wishId).links.find(({ id }) => id === linkId);
    if (found === undefined) {
      throw refusal(Code.NotFound, 'LINK_NOT_FOUND');
    }
    return found;
  };
  const valuesOf = (request: LinkValuesRequest) => {
    const address = request.address.trim();
    if (address === '') {
      throw refusal(Code.InvalidArgument, 'ADDRESS_REQUIRED');
    }
    if (!/^https?:\/\/./.test(address)) {
      throw refusal(Code.InvalidArgument, 'ADDRESS_MALFORMED');
    }
    return { address, name: request.name.trim() };
  };

  return {
    addWishLink: answer((request: LinkValuesRequest) => {
      const wish = findWish(request.wishId);
      const values = valuesOf(request);
      if (wish.links.some(({ id }) => id === request.linkId)) {
        return {};
      }
      if (wish.links.length >= MAXIMUM_LINKS) {
        throw refusal(Code.FailedPrecondition, 'TOO_MANY_LINKS');
      }
      wish.links.push(linkOf(request.linkId, values.address, values));
      return {};
    }),
    correctWishLink: answer((request: LinkValuesRequest & { readonly read?: LinkValues }) => {
      const found = find(request);
      const { address, name } = found;
      const { read } = request;
      const readValues = read && { address: read.address, name: read.name };
      Object.assign(found, merge({ address, name }, valuesOf(request), readValues, 'LINK_CHANGED'));
      return {};
    }),
    removeWishLink: answer((request: LinkRequest & { readonly read?: LinkValues }) => {
      const found = find(request);
      const { address, name } = found;
      checkRead(
        { address, name },
        request.read && { address: request.read.address, name: request.read.name },
        'LINK_CHANGED',
      );
      const wish = findWish(request.wishId);
      wish.links = wish.links.filter((other) => other !== found);
      return {};
    }),
  };
}
