// The images of the wishes of the fake group server: added, described, removed and refused as the real one does
// (wish_images.proto), for the few rules the screens show.
import { create } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';

import { Code, WishImageSchema, WishImageSize, type WishImage } from '@voyager/grpc-client';

import { nameOf } from './fakeQuestions';
import { checkRead, merge } from './merge';
import { refusal } from './refusal';

const MAXIMUM_IMAGES = 10;
const MAXIMUM_CAPTION_LENGTH = 100;

export interface StoredImage {
  readonly id: string;
  /** Empty for the user. */
  readonly author: string;
  caption: string;
  readonly image: Uint8Array;
  readonly thumbnail: Uint8Array;
}

/** An image of the user, unless the test says otherwise. */
export function imageOf(id: string, values: Partial<StoredImage> = {}): StoredImage {
  return {
    id,
    author: '',
    caption: '',
    image: bytesOf(`image ${id}`),
    thumbnail: bytesOf(`thumbnail ${id}`),
    ...values,
  };
}

/** Bytes a test recognizes, in place of those of a WebP file. */
export function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function imageMessage({ id, author, caption }: StoredImage): WishImage {
  return create(WishImageSchema, {
    imageId: id,
    caption,
    width: 640,
    height: 480,
    addedByMe: author === '',
    authorName: nameOf(author),
    addedAt: timestampFromDate(new Date('2026-12-29T12:00:00Z')),
  });
}

/** A wish, as far as its images are concerned. */
interface IllustratedWish {
  images: StoredImage[];
}

interface ImageRequest {
  readonly wishId: string;
  readonly imageId: string;
}

/**
 * The calls of the service of the images.
 * @param findWish Gives a wish, or refuses one that does not exist.
 * @param answer Wraps each call, to give the failure a test asked for.
 */
export function fakeImages(
  findWish: (id: string) => IllustratedWish,
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
) {
  const find = ({ wishId, imageId }: ImageRequest) => {
    const found = findWish(wishId).images.find(({ id }) => id === imageId);
    if (found === undefined) {
      throw refusal(Code.NotFound, 'IMAGE_NOT_FOUND');
    }
    return found;
  };

  return {
    addWishImage: answer(
      ({ wishId, imageId, image, thumbnail }: ImageRequest & Pick<StoredImage, 'image' | 'thumbnail'>) => {
        const wish = findWish(wishId);
        if (wish.images.some(({ id }) => id === imageId)) {
          return {};
        }
        if (wish.images.length >= MAXIMUM_IMAGES) {
          throw refusal(Code.FailedPrecondition, 'TOO_MANY_IMAGES');
        }
        wish.images.push(imageOf(imageId, { image, thumbnail }));
        return {};
      },
    ),
    captionWishImage: answer((request: ImageRequest & { readonly caption: string; readonly readCaption?: string }) => {
      const found = find(request);
      if (request.caption.length > MAXIMUM_CAPTION_LENGTH) {
        throw refusal(Code.InvalidArgument, 'CAPTION_TOO_LONG');
      }
      found.caption = merge(found.caption, request.caption.trim(), request.readCaption, 'CAPTION_CHANGED');
      return {};
    }),
    removeWishImage: answer((request: ImageRequest & { readonly readCaption?: string }) => {
      const found = find(request);
      checkRead(found.caption, request.readCaption, 'CAPTION_CHANGED');
      const wish = findWish(request.wishId);
      wish.images = wish.images.filter((other) => other !== found);
      return {};
    }),
    getWishImage: answer((request: ImageRequest & { readonly size: WishImageSize }) => {
      const found = find(request);
      return { content: request.size === WishImageSize.THUMBNAIL ? found.thumbnail : found.image };
    }),
  };
}
