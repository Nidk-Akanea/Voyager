// What the page of a wish holds while the user changes it, until they save it or give it up (spec
// docs/specs/projet-design-et-ambiance.md, "La page d'une envie").
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { saveWish, type SavedKey, type SaveResult } from './saveWish';
import { useStagedFiles } from './useStagedFiles';
import {
  afterReading,
  editItem,
  editPart,
  forgetItem,
  forgetPart,
  forgetSavedPart,
  hasLostEdits,
  ITEM_KINDS,
  itemsToSave,
  keepMyItem,
  keepMyPart,
  NO_EDITS,
  partsToSave,
  type ItemKind,
  type PartName,
  type WishEdits,
  type WishItems,
  type WishParts,
} from './wishEdits';

/** What became of the last saving. */
export interface SaveOutcome extends Pick<SaveResult, 'failures' | 'stoppedBy' | 'isComplete'> {
  /** The user stopped it. */
  readonly isInterrupted: boolean;
}

/** What the parts of the page share. */
export interface WishPageWork {
  /** The wish as it was last known: it stays when another member deletes it. */
  readonly wish: Wish;
  readonly edits: WishEdits;
  readonly files: ReturnType<typeof useStagedFiles>;
  readonly isSaving: boolean;
  /** Undefined until the page is saved, and once everything is given up. */
  readonly outcome: SaveOutcome | undefined;
  /** Counts the times the user gave everything up: the editor of the note then starts again. */
  readonly generation: number;
  readonly edit: <Name extends PartName>(name: Name, wanted: WishParts[Name]) => void;
  /** Gives up the change of a part: it shows as it is now. */
  readonly forget: (name: PartName) => void;
  /** Keeps what the user wants over what another member gave, which they read. */
  readonly keepMine: (name: PartName) => void;
  /** Adds or changes an item, or removes it with `undefined`. */
  readonly editItem: <Kind extends ItemKind>(kind: Kind, id: string, wanted: WishItems[Kind] | undefined) => void;
  readonly forgetItem: (kind: ItemKind, id: string) => void;
  readonly keepMyItem: (kind: ItemKind, id: string) => void;
}

/** Without what the server kept. */
function withoutSaved(edits: WishEdits, saved: ReadonlySet<SavedKey>): WishEdits {
  let next = edits;
  for (const name of Object.keys(edits.parts) as PartName[]) {
    if (saved.has(name)) {
      next = forgetSavedPart(next, name);
    }
  }
  for (const kind of ITEM_KINDS) {
    for (const id of edits.items[kind].keys()) {
      if (saved.has(`${kind}:${id}`)) {
        next = forgetItem(next, kind, id);
      }
    }
  }
  return next;
}

/**
 * Holds what the user changes on the page of a wish, saves it, and asks before they leave without saving.
 * @param opened The wish when its page opened.
 * @param now The wish as the board has it now; undefined once it is gone.
 * @param onReadAgain Reads the board again, and says whether it could.
 */
export function useWishPage(opened: Wish, now: Wish | undefined, onReadAgain: () => Promise<boolean>) {
  const { clients } = useAppContext();
  const [wish, setWish] = useState(opened);
  const [edits, setEdits] = useState(NO_EDITS);
  const [isSaving, setIsSaving] = useState(false);
  const [outcome, setOutcome] = useState<SaveOutcome>();
  const [generation, setGeneration] = useState(0);
  // Where the user was going when they were asked what to do with their changes.
  const [leaving, setLeaving] = useState<{ readonly leave: () => void }>();
  const leaveOnceSaved = useRef<() => void>(undefined);
  const saving = useRef<AbortController>(undefined);
  const files = useStagedFiles();

  if (now !== undefined && now !== wish) {
    setWish(now);
    setEdits(afterReading(now, edits));
  }

  // A file the server kept though its answer was lost: it is not one to add any more, even once it is removed.
  const { remove: removeFiles } = files;
  useEffect(() => {
    removeFiles(
      new Set([
        ...wish.images.map(({ imageId }) => imageId),
        ...wish.attachments.map(({ attachmentId }) => attachmentId),
      ]),
    );
  }, [removeFiles, wish]);

  const isUnsaved =
    partsToSave(wish, edits).length > 0 ||
    ITEM_KINDS.some((kind) => itemsToSave(wish, edits, kind).length > 0) ||
    files.files.some(({ state }) => state !== 'refused');
  const hasLost = hasLostEdits(wish, edits);

  // What the server said of a part says nothing of what the user now writes there.
  const forgetFailure = (key: SavedKey) => {
    setOutcome((last) => {
      if (last?.failures.has(key) !== true) {
        return last;
      }
      const failures = new Map(last.failures);
      failures.delete(key);
      return { ...last, failures };
    });
  };

  const save = async () => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    setOutcome(undefined);
    const { signal } = (saving.current = new AbortController());
    const { toSend, areSomeRefused } = await files.ready(signal);
    const result = await saveWish(clients, { wish, edits, files: toSend, signal });
    // Neither a file refused while it was prepared, nor what has no place left on the wish, is saved.
    const isComplete = result.isComplete && !areSomeRefused && !hasLost;
    if (signal.aborted) {
      // The user does not wait for the board: once it is read, what the server kept is no longer a change.
      void onReadAgain();
    } else if (await onReadAgain()) {
      // Until then, the page would show what was there before.
      setEdits((last) => withoutSaved(last, result.saved));
      files.remove(new Set([...result.saved].map((key) => key.replace(/^files:/, ''))));
    }
    setOutcome({ ...result, isComplete, isInterrupted: signal.aborted });
    setIsSaving(false);
    const leave = leaveOnceSaved.current;
    leaveOnceSaved.current = undefined;
    if (leave !== undefined) {
      if (isComplete) {
        leave();
      } else {
        // What is left is on screen, with the reason.
        setLeaving(undefined);
      }
    }
  };

  /** Stops the saving: what is not sent yet stays on the page, and the user stays there too. */
  const stopSaving = () => {
    saving.current?.abort();
  };

  const giveUp = () => {
    setEdits(NO_EDITS);
    files.clear();
    setOutcome(undefined);
    setGeneration((count) => count + 1);
  };

  /** Leaves the page, or first asks what to do with what is not saved. */
  const requestLeave = useCallback(
    (leave: () => void) => {
      if (isSaving) {
        leaveOnceSaved.current = leave;
      } else if (isUnsaved || hasLost) {
        setLeaving({ leave });
      } else {
        leave();
      }
    },
    [isSaving, isUnsaved, hasLost],
  );

  const work: WishPageWork = {
    wish,
    edits,
    files,
    isSaving,
    outcome,
    generation,
    edit: (name, wanted) => {
      forgetFailure(name);
      setEdits((last) => editPart(wish, last, name, wanted));
    },
    forget: (name) => {
      forgetFailure(name);
      setEdits((last) => forgetPart(last, name));
    },
    keepMine: (name) => {
      forgetFailure(name);
      setEdits((last) => keepMyPart(wish, last, name));
    },
    editItem: (kind, id, wanted) => {
      forgetFailure(`${kind}:${id}`);
      setEdits((last) => editItem(wish, last, kind, id, wanted));
    },
    forgetItem: (kind, id) => {
      forgetFailure(`${kind}:${id}`);
      setEdits((last) => forgetItem(last, kind, id));
    },
    keepMyItem: (kind, id) => {
      forgetFailure(`${kind}:${id}`);
      setEdits((last) => keepMyItem(wish, last, kind, id));
    },
  };

  return {
    work,
    isUnsaved,
    /** Whether the user typed something that can no longer be saved, and would lose by leaving. */
    hasLost,
    save,
    stopSaving,
    giveUp,
    requestLeave,
    /** What the question about the changes does; undefined while nothing is asked. */
    question:
      leaving === undefined
        ? undefined
        : {
            stay: () => {
              setLeaving(undefined);
            },
            leave: () => {
              setLeaving(undefined);
              leaving.leave();
            },
            saveAndLeave: () => {
              setLeaving(undefined);
              leaveOnceSaved.current = leaving.leave;
              void save();
            },
          },
  };
}
