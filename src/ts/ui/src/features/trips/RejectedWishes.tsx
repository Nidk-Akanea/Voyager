// The rejected wishes, which take no column: a button says how many there are and shows them on demand. While a wish that
// can be rejected is dragged, they are a place to drop it, always in sight (spec docs/specs/projet-page-du-voyage.md, "Les
// colonnes", rules 2 and 4).
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { ReactNode } from 'react';

import { NARROW_BOARD } from './styles';
import { REJECTED_WISHES_ID } from './useReturnToWish';

const useStyles = makeStyles({
  // In sight wherever the member is on a long board.
  target: {
    position: 'sticky',
    top: '16px',
    bottom: '16px',
    zIndex: 1,
    // Over the cards.
    padding: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow16,
    // Where the wishes to work on are above the rest, and may alone fill the window.
    [NARROW_BOARD]: {
      position: 'fixed',
      top: 'auto',
      insetInline: tokens.spacingHorizontalXXL,
    },
  },
});

export interface RejectedWishesProps {
  /** How many there are on the board. */
  readonly count: number;
  readonly isOpen: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** The wish being dragged can be rejected. */
  readonly isTarget: boolean;
  /** Their column. */
  readonly children: ReactNode;
}

export function RejectedWishes({ count, isOpen, onOpenChange, isTarget, children }: RejectedWishesProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  return (
    <>
      {count > 0 && (
        <div>
          <Button
            id={REJECTED_WISHES_ID}
            shape="circular"
            size="large"
            aria-expanded={isOpen}
            onClick={() => {
              onOpenChange(!isOpen);
            }}
          >
            {l10n.getString('wishes-rejected-count', { count })}
          </Button>
        </div>
      )}
      {(isTarget || (isOpen && count > 0)) && <div className={isTarget ? styles.target : undefined}>{children}</div>}
    </>
  );
}
