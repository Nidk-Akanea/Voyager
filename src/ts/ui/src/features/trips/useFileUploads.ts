// The files on their way to a wish, as images or as attached files: each is prepared, then sent, one after the other,
// so that they are added in the order they were chosen (spec docs/specs/projet-images-et-pieces-jointes.md, "Pour les
// deux", rule 7).
import { useCallback, useEffect, useRef, useState } from 'react';

import { failureMessageId, isTooManyFiles } from './failures';
import { newId } from './newId';

/** A file on its way, as the user sees it. */
export interface FileUpload {
  /** The identifier of the image or of the attached file to come: the same each time it is sent. */
  readonly id: string;
  readonly name: string;
  readonly state: 'waiting' | 'preparing' | 'sending' | 'failed';
  /** Why it failed. */
  readonly failureId?: string;
  /** Whether trying again may work: not for a file the app refuses. */
  readonly canRetry?: boolean;
}

/** A file to add, with the name the user knows it by. */
export interface ChosenFile {
  readonly file: Blob;
  readonly name: string;
}

/** A file ready to be sent. */
export interface PreparedFile<T> {
  readonly id: string;
  readonly name: string;
  readonly prepared: T;
  /** Gives up the sending. */
  readonly signal: AbortSignal;
}

/** What the files become. Its functions stay the same from one drawing to the next. */
export interface FileUploadsOptions<T> {
  /** The identifiers of those the wish already has. */
  readonly presentIds: readonly string[];
  readonly prepare: (file: Blob) => Promise<T>;
  /** Keeps what was prepared after a failure, to send it again: for a light content that takes time to make. */
  readonly keepsPrepared: boolean;
  /** The message for a file the app refuses, that choosing it again cannot change; undefined for another failure. */
  readonly refusalMessageId: (error: unknown) => string | undefined;
  readonly send: (file: PreparedFile<T>) => Promise<unknown>;
}

interface Work<T> extends ChosenFile {
  /** Kept after a failure when the options say so. */
  prepared?: T;
  /** Whether it waits in the line: a file that failed no longer does. */
  isWaiting: boolean;
  readonly abort: AbortController;
}

/** Everything still on its way is given up when the screen goes. */
export function useFileUploads<T>({
  presentIds,
  prepare,
  keepsPrepared,
  refusalMessageId,
  send,
}: FileUploadsOptions<T>) {
  const [uploads, setUploads] = useState<readonly FileUpload[]>([]);
  const works = useRef(new Map<string, Work<T>>());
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

  const update = useCallback((id: string, values: Partial<FileUpload>) => {
    setUploads((present) => present.map((upload) => (upload.id === id ? { ...upload, ...values } : upload)));
  }, []);

  const forget = useCallback((id: string) => {
    works.current.delete(id);
    setUploads((present) => present.filter((upload) => upload.id !== id));
  }, []);

  // The wish already has it: it was added after all, and only the answer of the server was lost.
  useEffect(() => {
    for (const id of presentIds) {
      if (works.current.has(id)) {
        forget(id);
      }
    }
  }, [forget, presentIds]);

  const run = useCallback(
    async (id: string) => {
      const work = works.current.get(id);
      // Given up while it waited, or refused with the one before.
      if (work?.isWaiting !== true) {
        return;
      }
      work.isWaiting = false;
      const { signal } = work.abort;
      try {
        let { prepared } = work;
        if (prepared === undefined) {
          update(id, { state: 'preparing' });
          prepared = await prepare(work.file);
        }
        if (keepsPrepared) {
          work.prepared = prepared;
        }
        if (signal.aborted) {
          return;
        }
        update(id, { state: 'sending' });
        await send({ id, name: work.name, prepared, signal });
        forget(id);
      } catch (error) {
        // Given up: it already left the list.
        if (signal.aborted) {
          return;
        }
        const refusalId = refusalMessageId(error);
        const failure = {
          state: 'failed',
          failureId: refusalId ?? failureMessageId(error),
          canRetry: refusalId === undefined,
        } as const;
        update(id, failure);
        // The wish is full: the next ones would be sent for nothing.
        if (isTooManyFiles(error)) {
          for (const [otherId, other] of works.current) {
            if (other.isWaiting) {
              other.isWaiting = false;
              update(otherId, failure);
            }
          }
        }
      }
    },
    [forget, keepsPrepared, prepare, refusalMessageId, send, update],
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
      for (const { id, file, name } of chosen) {
        works.current.set(id, { file, name, isWaiting: true, abort: new AbortController() });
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
      const work = works.current.get(id);
      if (work !== undefined) {
        work.isWaiting = true;
      }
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
