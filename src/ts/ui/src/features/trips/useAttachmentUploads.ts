// The PDF files on their way to be attached to a wish: each is sent as it is (readPdf.ts). They are heavy: one is read
// only when its turn comes, and read again when it is sent again.
import { useCallback, useMemo } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { PdfRefusedError, readPdf, type PdfRefusal } from './readPdf';
import { useFileUploads, type PreparedFile } from './useFileUploads';
import { useAddAttachment } from './wishAttachmentsApi';

const REFUSAL_MESSAGES: Readonly<Record<PdfRefusal, string>> = {
  'too-heavy': 'wishes-refused-attachment-too-large',
  'not-a-pdf': 'wishes-refused-attachment-not-a-pdf',
};

function refusalMessageId(error: unknown): string | undefined {
  return error instanceof PdfRefusedError ? REFUSAL_MESSAGES[error.refusal] : undefined;
}

export function useAttachmentUploads({ tripId, wishId, attachments }: Wish) {
  const { mutateAsync } = useAddAttachment(tripId);
  const presentIds = useMemo(() => attachments.map(({ attachmentId }) => attachmentId), [attachments]);
  const send = useCallback(
    ({ id, name, prepared, signal }: PreparedFile<Uint8Array>) =>
      mutateAsync({ wishId, attachmentId: id, fileName: name, content: prepared, signal }),
    [mutateAsync, wishId],
  );
  return useFileUploads({ presentIds, prepare: readPdf, keepsPrepared: false, refusalMessageId, send });
}
