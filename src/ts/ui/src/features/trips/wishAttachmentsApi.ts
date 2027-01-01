// Saves a file attached to a wish on the computer of the user. What is known of the files is read with the board
// (wishesApi.ts), and changed with the page of the wish (saveWish.ts); their content never comes to the page (ADR-0023).
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { AttachmentSaving, WishAttachment } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { wishesKey } from './wishesApi';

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
