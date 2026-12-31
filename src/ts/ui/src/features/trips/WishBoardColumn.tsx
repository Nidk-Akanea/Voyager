// A column of the board: its status, how many wishes it shows, and the wishes, in the order of the server. A wish
// dropped on it takes its status, when it can.
import { makeStyles, mergeClasses, Subtitle2, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type DragEvent, type ReactNode } from 'react';

import type { WishStatus } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { droppedWishId, isWishDrag } from './wishDrag';
import { statusMessageId } from './wishStanding';

const useStyles = makeStyles({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalS,
    backgroundColor: tokens.colorNeutralBackground3,
    borderRadius: tokens.borderRadiusLarge,
    // Always there, so that the column does not move when a wish comes over it.
    outline: `${tokens.strokeWidthThick} solid transparent`,
    // Over the column itself, not over the image of the trip, where it could be lost.
    outlineOffset: `calc(-1 * ${tokens.strokeWidthThick})`,
  },
  target: {
    outlineColor: tokens.colorBrandStroke1,
  },
  cards: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
});

export interface WishBoardColumnProps {
  readonly status: WishStatus;
  /** How many wishes it shows. */
  readonly count: number;
  /** Whether the wish being dragged can take this status, asked while it is over the column. */
  readonly accepts: () => boolean;
  readonly onDropWish: (wishId: string) => void;
  /** The cards of its wishes. */
  readonly children: ReactNode;
}

export function WishBoardColumn({ status, count, accepts, onDropWish, children }: WishBoardColumnProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [isTarget, setIsTarget] = useState(false);
  const name = l10n.getString(statusMessageId(status));

  const acceptWish = (event: DragEvent) => {
    if (isWishDrag(event.dataTransfer) && accepts()) {
      // Without this, the browser refuses the drop.
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setIsTarget(true);
    }
  };

  return (
    <section
      className={mergeClasses(styles.column, isTarget && styles.target)}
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
        if (isWishDrag(event.dataTransfer) && accepts()) {
          event.preventDefault();
          onDropWish(droppedWishId(event.dataTransfer));
        }
      }}
    >
      <Subtitle2 as="h3">{l10n.getString('wishes-column-title', { status: name, count })}</Subtitle2>
      <ul className={mergeClasses(shared.list, styles.cards)}>{children}</ul>
    </section>
  );
}
