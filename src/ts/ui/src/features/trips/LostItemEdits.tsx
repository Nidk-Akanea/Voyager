// What the user wrote about links, images or attached files that another member removed meanwhile: nothing is left to save,
// but the text is there to copy.
import { Button, MessageBar, MessageBarActions, MessageBarBody } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishPageWork } from './useWishPage';
import { lostItems, type ItemKind } from './wishEdits';

export interface LostItemEditsProps {
  readonly work: WishPageWork;
  readonly kind: ItemKind;
}

export function LostItemEdits({ work, kind }: LostItemEditsProps) {
  const { l10n } = useLocalization();
  const lost = lostItems(work.wish, work.edits, kind).map(([id, typed]) => ({
    id,
    text: typeof typed === 'string' ? typed : `${typed.name} ${typed.address}`.trim(),
  }));
  return lost.map(({ id, text }) => (
    <MessageBar key={id} intent="warning" layout="multiline">
      <MessageBarBody>{l10n.getString('wishes-item-gone', { text })}</MessageBarBody>
      <MessageBarActions>
        <Button
          size="small"
          onClick={() => {
            work.forgetItem(kind, id);
          }}
        >
          {l10n.getString('wishes-item-forget')}
        </Button>
      </MessageBarActions>
    </MessageBar>
  ));
}
