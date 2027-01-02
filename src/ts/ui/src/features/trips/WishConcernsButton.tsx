// How many things still hold the group back from deciding on a wish, on its card. Which ones is read on hover and with the
// keyboard, and on the page of the wish, which this opens (spec docs/specs/projet-page-du-voyage.md, "Les cartes", rule 6).
import { makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishConcern } from '@voyager/grpc-client';

import { ConcernIcon } from '../../components/icons';
import { useTripsStyles } from './styles';
import { WishConcernList } from './WishConcernList';

const useStyles = makeStyles({
  concerns: {
    gap: tokens.spacingHorizontalXS,
    fontSize: tokens.fontSizeBase400,
  },
});

export interface WishConcernsButtonProps {
  readonly concerns: readonly WishConcern[];
  readonly onClick: () => void;
}

export function WishConcernsButton({ concerns, onClick }: WishConcernsButtonProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const count = l10n.getString('wishes-concerns', { count: concerns.length });
  return (
    <Tooltip
      content={
        <>
          <strong aria-hidden>{count}</strong>
          <WishConcernList concerns={concerns} className={shared.list} />
        </>
      }
      relationship="description"
    >
      <button
        type="button"
        className={mergeClasses(shared.bareButton, styles.concerns)}
        aria-label={count}
        onClick={onClick}
      >
        <ConcernIcon aria-hidden />
        <span aria-hidden>{concerns.length}</span>
      </button>
    </Tooltip>
  );
}
