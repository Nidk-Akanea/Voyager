// A wish on the board, as light as the group needs there: a line, or a poster while the group works on it (spec
// docs/specs/projet-page-du-voyage.md, "Les cartes"). The rest is on its page, which the card opens.
import { makeStyles, tokens } from '@fluentui/react-components';

import { WishStatus, type Wish } from '@voyager/grpc-client';

import { startWishDrag } from './wishDrag';
import { WishLine } from './WishLine';
import type { WishMenuItemsProps } from './WishMenuItems';
import type { OpinionActions } from './WishOpinionChoice';
import { WishPoster } from './WishPoster';

const useStyles = makeStyles({
  card: {
    // For what it holds to know how wide it is.
    containerType: 'inline-size',
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadius3XLarge,
    // Only seen in the high contrast of Windows, which hides the backgrounds and the shadow.
    border: `${tokens.strokeWidthThin} solid transparent`,
    backgroundClip: 'padding-box',
    boxShadow: tokens.shadow4,
    cursor: 'pointer',
    ':hover': { boxShadow: tokens.shadow16 },
  },
});

/** What a line and a poster are given. */
export interface WishCardContentProps {
  readonly wish: Wish;
  /** The destinations of the trip, to name the one of the wish. */
  readonly destinations: readonly Wish[];
  /** Opens the page of the wish. */
  readonly onOpen: () => void;
  readonly opinion: OpinionActions;
  readonly menu: WishMenuItemsProps;
}

export interface WishCardProps extends Omit<WishMenuItemsProps, 'onGiveOpinion'>, OpinionActions {
  /** Opens the page of the wish. */
  readonly onOpen: () => void;
  /** The wish starts or stops being dragged. */
  readonly onDragChange: (dragging: boolean) => void;
  /** The card, or something on it, gets or loses the focus; not when the whole window does, nor when it is removed. */
  readonly onFocusChange: (hasFocus: boolean) => void;
}

export function WishCard({
  onDragChange,
  onFocusChange,
  onOpenOpinion,
  onOpinionGiven,
  onOpinionFailed,
  onOpen,
  ...menu
}: WishCardProps) {
  const styles = useStyles();
  const { wish, destinations, arranging } = menu;
  const Content = wish.status === WishStatus.TO_WORK_ON ? WishPoster : WishLine;

  return (
    <li
      className={styles.card}
      aria-label={wish.text}
      draggable={!arranging}
      onFocus={() => {
        onFocusChange(true);
      }}
      onBlur={({ currentTarget }) => {
        if (!currentTarget.contains(document.activeElement)) {
          onFocusChange(false);
        }
      }}
      onDragStart={(event) => {
        startWishDrag(event.dataTransfer, wish.wishId);
        onDragChange(true);
      }}
      onDragEnd={() => {
        onDragChange(false);
      }}
      // Anywhere on the card, as on its title, which the keyboard reaches; but not on its other buttons, nor in the menu,
      // drawn elsewhere, nor to select a text.
      onClick={({ currentTarget, target }) => {
        const isOnCard =
          target instanceof Element && currentTarget.contains(target) && target.closest('button, a') === null;
        if (isOnCard && document.getSelection()?.isCollapsed !== false) {
          onOpen();
        }
      }}
    >
      <Content
        wish={wish}
        destinations={destinations}
        onOpen={onOpen}
        opinion={{ onOpenOpinion, onOpinionGiven, onOpinionFailed }}
        menu={{
          ...menu,
          // Without the event of the click, which would be taken for the opinion asked for.
          onGiveOpinion: () => {
            onOpenOpinion();
          },
        }}
      />
    </li>
  );
}
