// What still holds the group back from deciding on a wish: how many concerns, and which ones (spec of the draft, "Les
// réserves", rule 3). The server says what counts.
import { Caption1Strong, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishConcern } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { WishConcernList } from './WishConcernList';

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

  return (
    <details open={concerns.length <= MAXIMUM_UNFOLDED}>
      <summary className={styles.title}>
        <Caption1Strong>{l10n.getString('wishes-concerns', { count: concerns.length })}</Caption1Strong>
      </summary>
      <WishConcernList concerns={concerns} className={mergeClasses(shared.list, styles.list)} />
    </details>
  );
}
