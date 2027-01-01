// One of the parts of a wish, or one of its items, tied to what the page of the wish holds (useWishPage.ts).
import type { ReactNode } from 'react';

import { EditedPart } from './EditedPart';
import type { WishPageWork } from './useWishPage';
import { isItemInConflict, isPartInConflict, isToBeRemoved, type ItemKind, type PartName } from './wishEdits';

export interface WishPartProps {
  readonly work: WishPageWork;
  readonly name: PartName;
  /** The part as it is now, for the user to read when another member changed it; undefined when there is none. */
  readonly now: ReactNode;
  readonly children: ReactNode;
}

export function WishPart({ work, name, now, children }: WishPartProps) {
  return (
    <EditedPart
      isInConflict={!work.isSaving && isPartInConflict(work.wish, work.edits, name)}
      theirs={now}
      failure={work.outcome?.failures.get(name)}
      onKeepMine={() => {
        work.keepMine(name);
      }}
      onTakeTheirs={() => {
        work.forget(name);
      }}
    >
      {children}
    </EditedPart>
  );
}

export interface WishItemPartProps {
  readonly work: WishPageWork;
  readonly kind: ItemKind;
  readonly id: string;
  /** As for a part. */
  readonly now: ReactNode;
  readonly children: ReactNode;
}

export function WishItemPart({ work, kind, id, now, children }: WishItemPartProps) {
  return (
    <EditedPart
      isInConflict={!work.isSaving && isItemInConflict(work.wish, work.edits, kind, id)}
      theirs={now}
      isRemoval={isToBeRemoved(work.edits, kind, id)}
      failure={work.outcome?.failures.get(`${kind}:${id}`)}
      onKeepMine={() => {
        work.keepMyItem(kind, id);
      }}
      onTakeTheirs={() => {
        work.forgetItem(kind, id);
      }}
    >
      {children}
    </EditedPart>
  );
}
