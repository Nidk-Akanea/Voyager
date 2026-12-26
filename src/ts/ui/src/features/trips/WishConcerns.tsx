// What still holds the group back from deciding on a wish: how many concerns, and which ones (spec of the draft, "Les
// réserves", rule 3). The server says what counts.
import { Caption1, Caption1Strong, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishConcernKind, type WishConcern } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { useMemberName } from './useMemberName';

// More than these are folded, so that the card stays short; their number stays in sight.
const MAXIMUM_UNFOLDED = 3;

const useStyles = makeStyles({
  title: {
    cursor: 'pointer',
    color: tokens.colorStatusWarningForeground1,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
  },
});

export function WishConcerns({ concerns }: { readonly concerns: readonly WishConcern[] }) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const memberName = useMemberName();
  const authorName = useMemberName('wishes-written-by-former-member');

  const textOf = (concern: WishConcern): string => {
    const member = { isMe: concern.raisedByMe, name: concern.memberName };
    switch (concern.kind) {
      case WishConcernKind.QUESTION:
        return l10n.getString('wishes-concern-question', { member: authorName(member), text: concern.text });
      case WishConcernKind.CONDITION:
        return l10n.getString('wishes-concern-condition', { member: memberName(member), text: concern.text });
      default:
        // A newer server may know other concerns: this version shows them without saying where they come from.
        return l10n.getString('wishes-concern-other', { member: memberName(member), text: concern.text });
    }
  };

  return (
    <details open={concerns.length <= MAXIMUM_UNFOLDED}>
      <summary className={styles.title}>
        <Caption1Strong>{l10n.getString('wishes-concerns', { count: concerns.length })}</Caption1Strong>
      </summary>
      <ul className={mergeClasses(shared.list, styles.list)}>
        {concerns.map((concern, index) => (
          // The place as a key: two concerns may say the same, and the list is drawn from the server's as it is.
          <li key={index}>
            <Caption1>{textOf(concern)}</Caption1>
          </li>
        ))}
      </ul>
    </details>
  );
}
