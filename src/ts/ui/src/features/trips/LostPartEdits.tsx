// What the user typed of a position, a period or a duration, once another member gave the wish a type that has none:
// nothing is left to save, but it is there to copy.
import { Body1, Button, MessageBar, MessageBarActions, MessageBarBody } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishPageWork } from './useWishPage';
import { lostParts } from './wishEdits';
import { durationOf, periodOf } from './wishTiming';
import { WishTimingText } from './WishTimingText';

export function LostPartEdits({ work }: { readonly work: WishPageWork }) {
  const { l10n } = useLocalization();
  const { position, period, duration } = work.edits.parts;
  return lostParts(work.wish, work.edits).map((name) => (
    <MessageBar key={name} intent="warning" layout="multiline">
      <MessageBarBody>
        {l10n.getString('wishes-part-gone')} {name === 'position' && <Body1>{position?.wanted}</Body1>}
        {name === 'period' && period !== undefined && <WishTimingText period={periodOf(period.wanted)} />}
        {name === 'duration' && duration !== undefined && <WishTimingText duration={durationOf(duration.wanted)} />}
      </MessageBarBody>
      <MessageBarActions>
        <Button
          size="small"
          onClick={() => {
            work.forget(name);
          }}
        >
          {l10n.getString('wishes-item-forget')}
        </Button>
      </MessageBarActions>
    </MessageBar>
  ));
}
