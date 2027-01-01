// The files the user adds on the page of a wish, as images or as attached files: each is checked at once, so that one that
// cannot be read says so, and is sent only when the page is saved (spec docs/specs/projet-design-et-ambiance.md, "La page
// d'une envie", rules 2 and 6).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { VoyagerClients } from '@voyager/grpc-client';

import { dataUrl } from './dataUrl';
import { FileNotReadableError } from './failures';
import { newId } from './newId';
import { ImageRefusedError, prepareImage, type ImageRefusal } from './prepareImage';
import { PdfRefusedError, readPdf, type PdfRefusal } from './readPdf';

const IMAGE_REFUSALS: Readonly<Record<ImageRefusal, string>> = {
  'too-heavy': 'wishes-image-refused-too-heavy',
  heic: 'wishes-image-refused-heic',
  'not-accepted': 'wishes-image-refused-not-accepted',
  unreadable: 'wishes-image-refused-unreadable',
};
const PDF_REFUSALS: Readonly<Record<PdfRefusal, string>> = {
  'too-heavy': 'wishes-refused-attachment-too-large',
  'not-a-pdf': 'wishes-refused-attachment-not-a-pdf',
};

/** A file to add, with the name the user knows it by. */
export interface ChosenFile {
  readonly file: Blob;
  readonly name: string;
}

export type StagedFileKind = 'image' | 'attachment';

/** A file the user adds, as the page shows it. */
export interface StagedFile {
  /** The identifier of the image or of the attached file to come: the same each time it is sent. */
  readonly id: string;
  readonly kind: StagedFileKind;
  readonly name: string;
  /** `refused`: the app cannot add it, and choosing it again would change nothing. */
  readonly state: 'preparing' | 'ready' | 'refused';
  /** Why it is refused. */
  readonly refusalId?: string;
  /** What the image looks like, small. */
  readonly preview?: string;
  readonly send: (clients: VoyagerClients, wishId: string, signal: AbortSignal) => Promise<unknown>;
}

type Prepared = Pick<StagedFile, 'preview' | 'send'>;

async function prepare(id: string, kind: StagedFileKind, { file, name }: ChosenFile): Promise<Prepared> {
  if (kind === 'image') {
    const prepared = await prepareImage(file);
    return {
      preview: dataUrl(prepared.thumbnail, 'image/webp'),
      send: ({ wishImages }, wishId, signal) =>
        wishImages.addWishImage({ wishId, imageId: id, ...prepared }, { signal }),
    };
  }
  await readPdf(file);
  return {
    // Read again when it is sent: several heavy files would fill the memory.
    send: async ({ wishAttachments }, wishId, signal) =>
      wishAttachments.addWishAttachment(
        { wishId, attachmentId: id, fileName: name, attachment: await readAgain(file) },
        { signal },
      ),
  };
}

/** The content of a file already checked; the user may have moved or changed it since. */
async function readAgain(file: Blob): Promise<Uint8Array> {
  try {
    return await readPdf(file);
  } catch {
    throw new FileNotReadableError();
  }
}

function refusalMessageId(error: unknown): string {
  if (error instanceof PdfRefusedError) {
    return PDF_REFUSALS[error.refusal];
  }
  return error instanceof ImageRefusedError ? IMAGE_REFUSALS[error.refusal] : 'wishes-refused-file-not-readable';
}

/** Holds the files the user adds, prepared one after the other, until they are saved or given up. */
export function useStagedFiles() {
  const [files, setFiles] = useState<readonly StagedFile[]>([]);
  // The same, for what waits while they are prepared: those given up have left it.
  const known = useRef<readonly StagedFile[]>([]);
  // One after the other: reducing an image takes a lot of memory. Resolved once the last one is ready, or refused.
  const line = useRef(Promise.resolve());

  const change = useCallback((next: (present: readonly StagedFile[]) => readonly StagedFile[]) => {
    known.current = next(known.current);
    setFiles(known.current);
  }, []);
  useEffect(
    () => () => {
      known.current = [];
    },
    [],
  );

  const add = useCallback(
    (kind: StagedFileKind, chosen: readonly ChosenFile[]) => {
      for (const file of chosen) {
        const id = newId();
        const notReady = () => Promise.reject(new Error('The file is not ready to be sent.'));
        change((present) => [...present, { id, kind, name: file.name, state: 'preparing', send: notReady }]);
        line.current = line.current.then(async () => {
          if (!known.current.some((staged) => staged.id === id)) {
            return;
          }
          let values: Partial<StagedFile>;
          try {
            values = { state: 'ready', ...(await prepare(id, kind, file)) };
          } catch (error) {
            values = { state: 'refused', refusalId: refusalMessageId(error) };
          }
          change((present) => present.map((staged) => (staged.id === id ? { ...staged, ...values } : staged)));
        });
      }
    },
    [change],
  );

  /** Gives up files: one the user no longer wants, or those the server kept. */
  const remove = useCallback(
    (ids: ReadonlySet<string>) => {
      change((present) => present.filter(({ id }) => !ids.has(id)));
    },
    [change],
  );

  const clear = useCallback(() => {
    change(() => []);
  }, [change]);

  /**
   * The files to send, once all are prepared, and whether some are refused: these stay on the page.
   * @param signal Stops waiting for them.
   */
  const ready = useCallback(async (signal: AbortSignal) => {
    const stopped = new Promise<void>((resolve) => {
      signal.addEventListener('abort', () => {
        resolve();
      });
    });
    await Promise.race([line.current, stopped]);
    return {
      toSend: known.current.filter(({ state }) => state === 'ready'),
      areSomeRefused: known.current.some(({ state }) => state === 'refused'),
    };
  }, []);

  return useMemo(() => ({ files, add, remove, clear, ready }), [files, add, remove, clear, ready]);
}
