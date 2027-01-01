// Saves the page of a wish (spec docs/specs/projet-design-et-ambiance.md, "La page d'une envie", rules 2 and 4 to 6): each
// part the user changed is sent on its own, with what they read, so that the server keeps what the others did meanwhile.
// What it refuses does not stop the rest.
import { create } from '@bufbuild/protobuf';

import {
  describeServerProblem,
  WishDetailsSchema,
  WishTimingSchema,
  type VoyagerClients,
  type Wish,
} from '@voyager/grpc-client';

import { textOf } from '../../components/formattedText/blocks';
import { isNotFound, isTooManyFiles, isWishNotFound } from './failures';
import type { StagedFile } from './useStagedFiles';
import {
  currentPart,
  hasPart,
  isItemInConflict,
  isPartInConflict,
  itemsToSave,
  partsToSave,
  type Edit,
  type ItemKind,
  type PartName,
  type WishEdits,
  type WishItems,
  type WishParts,
} from './wishEdits';
import { durationOf, periodOf } from './wishTiming';

/** What names a part or an item in the result: `text`, `links:<id>`, `files:<id>`. */
export type SavedKey = PartName | `${ItemKind | 'files'}:${string}`;

export interface SaveResult {
  /** What the server kept. */
  readonly saved: ReadonlySet<SavedKey>;
  /** Why it refused the others. */
  readonly failures: ReadonlyMap<SavedKey, unknown>;
  /** What stopped it all: the server does not answer or refuses this app, or the wish is gone. Not the user. */
  readonly stoppedBy?: unknown;
  /** Whether nothing is left to save. */
  readonly isComplete: boolean;
}

export interface WishToSave {
  /** The wish as it is known now. */
  readonly wish: Wish;
  readonly edits: WishEdits;
  /** The files to add, ready to be sent. */
  readonly files: readonly StagedFile[];
  /** Stops the saving: what was not sent yet stays to save. */
  readonly signal: AbortSignal;
}

/** Sends what the user changed, one change after the other. Never fails: the result says what was kept, and why not. */
export async function saveWish(
  clients: VoyagerClients,
  { wish, edits, files, signal }: WishToSave,
): Promise<SaveResult> {
  const { wishId } = wish;
  const saved = new Set<SavedKey>();
  const failures = new Map<SavedKey, unknown>();
  let stopped: { readonly by: unknown } | undefined;
  let isComplete = true;

  // A function: it may change while a call is running.
  const isStoppedByUser = () => signal.aborted;

  /** Sends one change; says whether it was done. */
  const send = async (key: SavedKey, call: () => Promise<unknown>): Promise<boolean> => {
    if (stopped !== undefined || isStoppedByUser()) {
      isComplete = false;
      return false;
    }
    try {
      await call();
      saved.add(key);
      return true;
    } catch (error) {
      isComplete = false;
      // Stopped by the user: that is no refusal. The server may have done it all the same: the board says so.
      if (isStoppedByUser()) {
        return false;
      }
      if (describeServerProblem(error) !== 'failed' || isWishNotFound(error)) {
        stopped = { by: error };
      } else {
        failures.set(key, error);
      }
      return false;
    }
  };

  /** Whether the user must first choose between theirs and that of another member. */
  const waits = (itemKind: ItemKind, id: string) => {
    const isInConflict = isItemInConflict(wish, edits, itemKind, id);
    isComplete &&= !isInConflict;
    return isInConflict;
  };

  // The type the server knows: the position, the period and the duration, sent after it, depend on it.
  let { kind } = wish;
  const toSave = new Set(partsToSave(wish, edits));
  /** Sends a part the user changed; says whether it was done. One in conflict waits for the user to choose. */
  const sendPart = async <Name extends PartName>(
    name: Name,
    call: (edit: Edit<WishParts[Name]>) => Promise<unknown>,
  ): Promise<boolean> => {
    const edit: Edit<WishParts[Name]> | undefined = edits.parts[name];
    if (edit === undefined || !toSave.has(name)) {
      return false;
    }
    if (isPartInConflict(wish, edits, name) || !hasPart(kind, name)) {
      isComplete = false;
      return false;
    }
    return send(name, () => call(edit));
  };

  await sendPart('text', ({ read, wanted }) =>
    clients.wishes.updateWish(
      {
        wishId,
        details: create(WishDetailsSchema, { text: wanted, kind: wish.kind }),
        readDetails: create(WishDetailsSchema, { text: read, kind: wish.kind }),
      },
      { signal },
    ),
  );
  const isKindSaved = await sendPart('kind', ({ read, wanted }) =>
    clients.wishes.updateWish(
      {
        wishId,
        // The text is that of the wish as the server holds it: the same as read, it stays as it is now.
        details: create(WishDetailsSchema, { text: wish.text, kind: wanted }),
        readDetails: create(WishDetailsSchema, { text: wish.text, kind: read }),
      },
      { signal },
    ),
  );
  if (isKindSaved) {
    kind = edits.parts.kind?.wanted ?? kind;
  }
  await sendPart('note', ({ read, wanted }) =>
    clients.wishes.changeWishNote({ wishId, note: wanted.text ?? textOf([]), readVersion: read.version }, { signal }),
  );
  await sendPart('position', ({ read, wanted }): Promise<unknown> =>
    wanted.trim() === ''
      ? clients.wishes.removeWishPosition({ wishId, readCoordinates: read }, { signal })
      : clients.wishes.giveWishPosition({ wishId, coordinates: wanted, readCoordinates: read }, { signal }),
  );
  // Each with the other as the user reads it now, which leaves it alone.
  const period = periodOf(currentPart(wish, 'period'));
  const duration = durationOf(currentPart(wish, 'duration'));
  await sendPart('period', ({ read, wanted }) =>
    clients.wishes.changeWishTiming(
      {
        wishId,
        period: periodOf(wanted),
        duration,
        read: create(WishTimingSchema, { period: periodOf(read), duration }),
      },
      { signal },
    ),
  );
  await sendPart('duration', ({ read, wanted }) =>
    clients.wishes.changeWishTiming(
      {
        wishId,
        period,
        duration: durationOf(wanted),
        read: create(WishTimingSchema, { period, duration: durationOf(read) }),
      },
      { signal },
    ),
  );

  // The removals first: they make room for what is added. What is already gone is removed.
  const removeAll = async <Kind extends ItemKind>(
    itemKind: Kind,
    remove: (id: string, read: WishItems[Kind] | undefined) => Promise<unknown>,
  ) => {
    for (const [id, { read, wanted }] of itemsToSave(wish, edits, itemKind)) {
      if (wanted === undefined && !waits(itemKind, id)) {
        await send(`${itemKind}:${id}`, () =>
          remove(id, read).catch((error: unknown) => {
            if (!isNotFound(error)) {
              throw error;
            }
          }),
        );
      }
    }
  };
  await removeAll('links', (linkId, read) => clients.wishLinks.removeWishLink({ wishId, linkId, read }, { signal }));
  await removeAll('images', (imageId, readCaption) =>
    clients.wishImages.removeWishImage({ wishId, imageId, readCaption }, { signal }),
  );
  await removeAll('attachments', (attachmentId, readName) =>
    clients.wishAttachments.removeWishAttachment({ wishId, attachmentId, readName }, { signal }),
  );

  for (const [linkId, { read, wanted }] of itemsToSave(wish, edits, 'links')) {
    if (wanted !== undefined && !waits('links', linkId)) {
      await send(`links:${linkId}`, (): Promise<unknown> =>
        read === undefined
          ? clients.wishLinks.addWishLink({ wishId, linkId, ...wanted }, { signal })
          : clients.wishLinks.correctWishLink({ wishId, linkId, ...wanted, read }, { signal }),
      );
    }
  }
  for (const [imageId, { read, wanted }] of itemsToSave(wish, edits, 'images')) {
    if (wanted !== undefined && !waits('images', imageId)) {
      await send(`images:${imageId}`, () =>
        clients.wishImages.captionWishImage({ wishId, imageId, caption: wanted, readCaption: read }, { signal }),
      );
    }
  }
  for (const [attachmentId, { read, wanted }] of itemsToSave(wish, edits, 'attachments')) {
    if (wanted !== undefined && !waits('attachments', attachmentId)) {
      await send(`attachments:${attachmentId}`, () =>
        clients.wishAttachments.renameWishAttachment(
          { wishId, attachmentId, name: wanted, readName: read },
          { signal },
        ),
      );
    }
  }

  // Once the wish has all the files of a kind it can, the next ones would be sent for nothing: they are heavy.
  const full = new Map<StagedFile['kind'], unknown>();
  for (const file of files) {
    const key: SavedKey = `files:${file.id}`;
    if (full.has(file.kind)) {
      isComplete = false;
      failures.set(key, full.get(file.kind));
      continue;
    }
    await send(key, () => file.send(clients, wishId, signal));
    if (isTooManyFiles(failures.get(key))) {
      full.set(file.kind, failures.get(key));
    }
  }

  return { saved, failures, stoppedBy: stopped?.by, isComplete };
}
