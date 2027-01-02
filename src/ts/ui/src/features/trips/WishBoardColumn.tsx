// A column of the board: its status, how many wishes it shows, and the wishes, in the order of the server. A wish
// dropped on it takes its status, when it can; the columns that can take the one being dragged have a dashed outline.
import { Body1, makeStyles, mergeClasses, Subtitle1, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type DragEvent, type ReactNode } from 'react';

import { WishStatus } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { useTripsStyles } from './styles';
import { droppedWishId, isWishDrag } from './wishDrag';
import { COLUMN_LOOKS } from './wishStanding';

const useStyles = makeStyles({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    minWidth: 0,
    borderRadius: tokens.borderRadiusXLarge,
  },
  acceptsDrop: {
    outline: `${tokens.strokeWidthThick} dashed ${tokens.colorNeutralStrokeAccessible}`,
    outlineOffset: tokens.spacingVerticalXS,
  },
  target: {
    outlineStyle: 'solid',
    backgroundColor: tokens.colorNeutralBackgroundAlpha,
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  icon: {
    fontSize: tokens.fontSizeBase500,
  },
  count: {
    fontWeight: tokens.fontWeightRegular,
  },
  cards: {
    display: 'grid',
    alignItems: 'start',
  },
  // As many side by side as the column has room for.
  lines: {
    gap: tokens.spacingVerticalS,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))',
  },
  posters: {
    gap: tokens.spacingVerticalM,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(205px, 100%), 1fr))',
  },
  // In place of the cards, while a wish can be dropped there.
  dropHint: {
    padding: tokens.spacingVerticalXL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    textAlign: 'center',
  },
});

export interface WishBoardColumnProps {
  readonly status: WishStatus;
  /** How many wishes it shows. */
  readonly count: number;
  /** The wish being dragged can take this status. */
  readonly acceptsDrop: boolean;
  /** Said in place of the cards, while the column is above all a place to drop a wish. */
  readonly dropHint?: string;
  readonly className?: string;
  readonly onDropWish: (wishId: string) => void;
  /** The cards of its wishes. */
  readonly children: ReactNode;
}

export function WishBoardColumn({
  status,
  count,
  acceptsDrop,
  dropHint,
  className,
  onDropWish,
  children,
}: WishBoardColumnProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [isTarget, setIsTarget] = useState(false);
  const onBackdrop = useOnBackdropClass();
  const look = COLUMN_LOOKS.get(status);
  const name = l10n.getString(look?.nameId ?? 'wishes-status-other');

  const acceptWish = (event: DragEvent) => {
    if (isWishDrag(event.dataTransfer) && acceptsDrop) {
      // Without this, the browser refuses the drop.
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setIsTarget(true);
    }
  };

  return (
    <section
      className={mergeClasses(
        styles.column,
        acceptsDrop && styles.acceptsDrop,
        acceptsDrop && isTarget && styles.target,
        onBackdrop,
        className,
      )}
      aria-label={name}
      // Both: a quick gesture may end before the browser says that the wish is over the column.
      onDragEnter={acceptWish}
      onDragOver={acceptWish}
      onDragLeave={(event) => {
        // Going over a card of the column leaves the column only in the eyes of the browser.
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
          setIsTarget(false);
        }
      }}
      onDrop={(event) => {
        setIsTarget(false);
        if (isWishDrag(event.dataTransfer) && acceptsDrop) {
          event.preventDefault();
          onDropWish(droppedWishId(event.dataTransfer));
        }
      }}
    >
      <Subtitle1 as="h2" className={styles.title}>
        {look !== undefined && <look.Icon aria-hidden className={styles.icon} />}
        {name}
        {/* Apart for a screen reader too. */} <span className={styles.count}>{count}</span>
      </Subtitle1>
      {dropHint === undefined ? (
        <ul
          className={mergeClasses(
            shared.list,
            styles.cards,
            status === WishStatus.TO_WORK_ON ? styles.posters : styles.lines,
          )}
        >
          {children}
        </ul>
      ) : (
        <Body1 className={styles.dropHint}>{dropHint}</Body1>
      )}
    </section>
  );
}
