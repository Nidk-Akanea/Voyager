// The files on their way to become images of a wish: each is reduced, then sent, one after the other, so that they are added
// in the order they were chosen (spec docs/specs/projet-images-et-pieces-jointes.md, "Pour les deux", rule 7).
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { failureMessageId } from './failures';
import { newId } from './newId';
import { ImageRefusedError, prepareImage, type ImageRefusal, type PreparedImage } from './prepareImage';
import { useAddImage } from './wishImagesApi';

const REFUSAL_MESSAGES: Readonly<Record<ImageRefusal, string>> = {
  'too-heavy': 'wishes-image-refused-too-heavy',
  heic: 'wishes-image-refused-heic',
  'not-accepted': 'wishes-image-refused-not-accepted',
  unreadable: 'wishes-image-refused-unreadable',
};

/** A file on its way, as the user sees it. */
export interface ImageUpload {
  /** The identifier of the image to come: the same each time it is sent. */
  readonly id: string;
  readonly name: string;
  readonly state: 'waiting' | 'preparing' | 'sending' | 'failed';
  /** Why it failed. */
  readonly failureId?: string;
  /** Whether trying again may work: not for a file that cannot become an image. */
  readonly canRetry?: boolean;
}

/** A file to add, with the name the user knows it by. */
export interface ChosenFile {
  readonly file: Blob;
  readonly name: string;
}

interface Work {
  readonly file: Blob;
  /** Kept after a failure: the same image is sent again. */
  prepared?: PreparedImage;
  readonly abort: AbortController;
}

/** Everything still on its way is given up when the screen goes. */
export function useImageUploads({ tripId, wishId, images }: Wish) {
  const [uploads, setUploads] = useState<readonly ImageUpload[]>([]);
  const { mutateAsync: send } = useAddImage(tripId);
  const works = useRef(new Map<string, Work>());
  // Resolved once the last file of the line is done with.
  const line = useRef(Promise.resolve());

  useEffect(() => {
    const present = works.current;
    return () => {
      for (const { abort } of present.values()) {
        abort.abort();
      }
      present.clear();
    };
  }, []);

  const update = useCallback((id: string, values: Partial<ImageUpload>) => {
    setUploads((present) => present.map((upload) => (upload.id === id ? { ...upload, ...values } : upload)));
  }, []);

  const forget = useCallback((id: string) => {
    works.current.delete(id);
    setUploads((present) => present.filter((upload) => upload.id !== id));
  }, []);

  // The wish already has it: it was added after all, and only the answer of the server was lost.
  useEffect(() => {
    for (const { imageId } of images) {
      if (works.current.has(imageId)) {
        forget(imageId);
      }
    }
  }, [forget, images]);

  const run = useCallback(
    async (id: string) => {
      const work = works.current.get(id);
      // Given up while it waited.
      if (work === undefined) {
        return;
      }
      const { signal } = work.abort;
      try {
        if (work.prepared === undefined) {
          update(id, { state: 'preparing' });
          work.prepared = await prepareImage(work.file);
        }
        if (signal.aborted) {
          return;
        }
        update(id, { state: 'sending' });
        await send({ wishId, imageId: id, prepared: work.prepared, signal });
        forget(id);
      } catch (error) {
        // Given up: it already left the list.
        if (!signal.aborted) {
          update(
            id,
            error instanceof ImageRefusedError
              ? { state: 'failed', failureId: REFUSAL_MESSAGES[error.refusal], canRetry: false }
              : { state: 'failed', failureId: failureMessageId(error), canRetry: true },
          );
        }
      }
    },
    [forget, send, update, wishId],
  );

  const enqueue = useCallback(
    (id: string) => {
      line.current = line.current.then(() => run(id));
    },
    [run],
  );

  /** Adds files to the line. */
  const add = useCallback(
    (files: readonly ChosenFile[]) => {
      const chosen = files.map(({ file, name }) => ({ id: newId(), file, name }));
      for (const { id, file } of chosen) {
        works.current.set(id, { file, abort: new AbortController() });
      }
      setUploads((present) => [...present, ...chosen.map(({ id, name }) => ({ id, name, state: 'waiting' as const }))]);
      for (const { id } of chosen) {
        enqueue(id);
      }
    },
    [enqueue],
  );

  /** Sends again a file whose sending failed. */
  const retry = useCallback(
    (id: string) => {
      update(id, { state: 'waiting', failureId: undefined, canRetry: undefined });
      enqueue(id);
    },
    [enqueue, update],
  );

  /** Gives up a file, wherever it is; one that failed leaves the list. */
  const abandon = useCallback(
    (id: string) => {
      works.current.get(id)?.abort.abort();
      forget(id);
    },
    [forget],
  );

  return { uploads, add, retry, abandon };
}
