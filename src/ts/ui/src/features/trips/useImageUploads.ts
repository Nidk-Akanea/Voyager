// The files on their way to become images of a wish: each is reduced before it is sent (prepareImage.ts).
import { useCallback, useMemo } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { ImageRefusedError, prepareImage, type ImageRefusal, type PreparedImage } from './prepareImage';
import { useFileUploads, type PreparedFile } from './useFileUploads';
import { useAddImage } from './wishImagesApi';

const REFUSAL_MESSAGES: Readonly<Record<ImageRefusal, string>> = {
  'too-heavy': 'wishes-image-refused-too-heavy',
  heic: 'wishes-image-refused-heic',
  'not-accepted': 'wishes-image-refused-not-accepted',
  unreadable: 'wishes-image-refused-unreadable',
};

function refusalMessageId(error: unknown): string | undefined {
  return error instanceof ImageRefusedError ? REFUSAL_MESSAGES[error.refusal] : undefined;
}

export function useImageUploads({ tripId, wishId, images }: Wish) {
  const { mutateAsync } = useAddImage(tripId);
  const presentIds = useMemo(() => images.map(({ imageId }) => imageId), [images]);
  const send = useCallback(
    ({ id, prepared, signal }: PreparedFile<PreparedImage>) => mutateAsync({ wishId, imageId: id, prepared, signal }),
    [mutateAsync, wishId],
  );
  return useFileUploads({ presentIds, prepare: prepareImage, keepsPrepared: true, refusalMessageId, send });
}
