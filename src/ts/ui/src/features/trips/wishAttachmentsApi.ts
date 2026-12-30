// Adds, renames and removes the files attached to the wishes of a trip, on the server
// (proto/voyager/trips/v1/wish_attachments.proto), and saves them on the computer of the user. What is known of them is
// read with the board (wishesApi.ts), again after each change; their content never comes to the page (ADR-0023).
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { AttachmentSaving, WishAttachment } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { useWishChange, wishesKey } from './wishesApi';

/** What a member does with a file already attached. */
export type AttachmentChange = { readonly wishId: string; readonly attachmentId: string } & (
  { readonly kind: 'rename'; readonly name: string } | { readonly kind: 'remove' }
);

/** What a member is about to change, with the file as it was when they started. */
export interface AttachmentDraft {
  readonly kind: AttachmentChange['kind'];
  readonly attachment: WishAttachment;
}

/** A file to attach, with the identifier the app made for it. */
export interface NewAttachment {
  readonly wishId: string;
  readonly attachmentId: string;
  readonly fileName: string;
  readonly content: Uint8Array;
  /** Gives up the sending. */
  readonly signal: AbortSignal;
}

/** Attaches a file after those the wish has. */
export function useAddAttachment(tripId: string) {
  return useWishChange(
    tripId,
    ({ wishAttachments }, { wishId, attachmentId, fileName, content, signal }: NewAttachment) =>
      wishAttachments.addWishAttachment({ wishId, attachmentId, fileName, attachment: content }, { signal }),
    { isHeavy: true },
  );
}

/** Changes the name of an attached file, or removes the file for good. */
export function useChangeAttachment(tripId: string) {
  return useWishChange(tripId, ({ wishAttachments }, change: AttachmentChange): Promise<unknown> => {
    const { wishId, attachmentId } = change;
    return change.kind === 'rename'
      ? wishAttachments.renameWishAttachment({ wishId, attachmentId, name: change.name })
      : wishAttachments.removeWishAttachment({ wishId, attachmentId });
  });
}

/** Saves an attached file where the user chooses, by the desktop app, and says what became of it. */
export function useSaveAttachment({ tripId, wishId }: { readonly tripId: string; readonly wishId: string }) {
  const { saveAttachment } = useAppContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ attachmentId }: WishAttachment): Promise<AttachmentSaving> =>
      saveAttachment === undefined ? Promise.resolve('failed') : saveAttachment(wishId, attachmentId),
    onSuccess: (saving) => {
      // Removed by another member: the board, read again, no longer has it.
      if (saving === 'gone') {
        void queryClient.invalidateQueries({ queryKey: wishesKey(tripId) });
      }
    },
  });
}
