// The files attached to the wishes of the fake group server: added, renamed, removed and refused as the real one does
// (wish_attachments.proto), for the few rules the screens show.
import { create } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';

import { Code, WishAttachmentSchema, type WishAttachment } from '@voyager/grpc-client';

import { nameOf } from './fakeQuestions';
import { checkRead, merge } from './merge';
import { refusal } from './refusal';

const MAXIMUM_ATTACHMENTS = 5;
const MAXIMUM_NAME_LENGTH = 100;

export interface StoredAttachment {
  readonly id: string;
  /** Empty for the user. */
  readonly author: string;
  name: string;
  readonly byteCount: number;
}

/** A file of the user, unless the test says otherwise. */
export function attachmentOf(id: string, values: Partial<StoredAttachment> = {}): StoredAttachment {
  return { id, author: '', name: `${id}.pdf`, byteCount: 2_500_000, ...values };
}

export function attachmentMessage({ id, author, name, byteCount }: StoredAttachment): WishAttachment {
  return create(WishAttachmentSchema, {
    attachmentId: id,
    name,
    byteCount,
    addedByMe: author === '',
    authorName: nameOf(author),
    addedAt: timestampFromDate(new Date('2026-12-30T12:00:00Z')),
  });
}

/** A wish, as far as its attached files are concerned. */
interface DocumentedWish {
  attachments: StoredAttachment[];
}

interface AttachmentRequest {
  readonly wishId: string;
  readonly attachmentId: string;
}

/**
 * The calls of the service of the attached files the page may make.
 * @param findWish Gives a wish, or refuses one that does not exist.
 * @param answer Wraps each call, to give the failure a test asked for.
 */
export function fakeAttachments(
  findWish: (id: string) => DocumentedWish,
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
) {
  const find = ({ wishId, attachmentId }: AttachmentRequest) => {
    const found = findWish(wishId).attachments.find(({ id }) => id === attachmentId);
    if (found === undefined) {
      throw refusal(Code.NotFound, 'ATTACHMENT_NOT_FOUND');
    }
    return found;
  };

  return {
    addWishAttachment: answer(
      ({
        wishId,
        attachmentId,
        fileName,
        attachment,
      }: AttachmentRequest & { readonly fileName: string; readonly attachment: Uint8Array }) => {
        const wish = findWish(wishId);
        if (wish.attachments.some(({ id }) => id === attachmentId)) {
          return {};
        }
        if (wish.attachments.length >= MAXIMUM_ATTACHMENTS) {
          throw refusal(Code.FailedPrecondition, 'TOO_MANY_ATTACHMENTS');
        }
        wish.attachments.push(attachmentOf(attachmentId, { name: fileName, byteCount: attachment.length }));
        return {};
      },
    ),
    renameWishAttachment: answer(
      (request: AttachmentRequest & { readonly name: string; readonly readName?: string }) => {
        const found = find(request);
        const name = request.name.trim();
        if (name === '') {
          throw refusal(Code.InvalidArgument, 'ATTACHMENT_NAME_REQUIRED');
        }
        if (name.length > MAXIMUM_NAME_LENGTH) {
          throw refusal(Code.InvalidArgument, 'ATTACHMENT_NAME_TOO_LONG');
        }
        found.name = merge(found.name, name, request.readName, 'ATTACHMENT_NAME_CHANGED');
        return {};
      },
    ),
    removeWishAttachment: answer((request: AttachmentRequest & { readonly readName?: string }) => {
      const found = find(request);
      checkRead(found.name, request.readName, 'ATTACHMENT_NAME_CHANGED');
      const wish = findWish(request.wishId);
      wish.attachments = wish.attachments.filter((other) => other !== found);
      return {};
    }),
  };
}
