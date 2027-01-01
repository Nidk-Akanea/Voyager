// Removes a link, an image or an attached file when the page of the wish is saved; until then, the same button keeps it.
import { Button, Caption1Strong } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { WishPageWork } from './useWishPage';
import { isToBeRemoved, type ItemKind, type WishItems } from './wishEdits';

export interface RemoveItemButtonProps {
  readonly work: WishPageWork;
  readonly kind: ItemKind;
  readonly id: string;
  readonly removeLabel: string;
}

export function RemoveItemButton({ work, kind, id, removeLabel }: RemoveItemButtonProps) {
  const { l10n } = useLocalization();
  const isRemoved = isToBeRemoved(work.edits, kind, id);
  // What the user was typing when they removed it: keeping it after all gives it back.
  const [typed, setTyped] = useState<WishItems[ItemKind]>();
  return (
    <>
      <span role="status">
        {isRemoved && <Caption1Strong>{l10n.getString('wishes-item-to-remove')}</Caption1Strong>}
      </span>
      <Button
        size="small"
        onClick={() => {
          if (isRemoved && typed !== undefined) {
            work.editItem(kind, id, typed);
          } else if (isRemoved) {
            work.forgetItem(kind, id);
          } else {
            setTyped(work.edits.items[kind].get(id)?.wanted);
            work.editItem(kind, id, undefined);
          }
        }}
      >
        {isRemoved ? l10n.getString('wishes-item-keep') : removeLabel}
      </Button>
    </>
  );
}
