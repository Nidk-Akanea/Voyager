// A wish on the board: what it is, with the start of its note, where the group stands (spec of the board, "Le tableau",
// rule 3), and what a member may do with it. The rest is on its page, which the card opens.
import {
  Badge,
  Button,
  Caption1,
  Caption1Strong,
  Link,
  makeStyles,
  Menu,
  MenuButton,
  MenuList,
  MenuPopover,
  MenuTrigger,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useNotedBy } from './useNotedBy';
import { openButtonId } from './useReturnToWish';
import { startWishDrag } from './wishDrag';
import { WishAgreementText } from './WishAgreementText';
import { kindMessageId } from './wishKinds';
import { WishConcerns } from './WishConcerns';
import { WishMenuItems, type WishMenuItemsProps } from './WishMenuItems';
import { WishNoteExtract } from './WishNoteExtract';
import { WishOpinions } from './WishOpinions';
import { WishQuestionsButton } from './WishQuestionsButton';
import { myOpinion } from './wishStanding';
import { WishTimingText } from './WishTimingText';

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow2,
    // A long link in a note breaks instead of widening the column.
    overflowWrap: 'anywhere',
    cursor: 'pointer',
  },
  title: {
    fontWeight: tokens.fontWeightSemibold,
    textAlign: 'start',
    overflowWrap: 'anywhere',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalXS,
  },
});

/** The destinations of the menu also name the one of the wish. */
export interface WishCardProps extends WishMenuItemsProps {
  /** The wish starts or stops being dragged. */
  readonly onDragChange: (dragging: boolean) => void;
  readonly onGiveOpinion: () => void;
  readonly onOpenQuestions: () => void;
  /** Opens the page of the wish. */
  readonly onOpen: () => void;
}

export function WishCard({
  wish,
  nextStatuses,
  destinations,
  arranging,
  onArrange,
  onMove,
  onDragChange,
  onGiveOpinion,
  onOpenQuestions,
  onOpen,
  onDelete,
}: WishCardProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const notedBy = useNotedBy(wish);
  const destination = destinations.find((candidate) => candidate.wishId === wish.destinationId);
  const holds = [
    wish.position !== undefined && l10n.getString('wishes-position'),
    wish.images.length > 0 && l10n.getString('wishes-images-count', { count: wish.images.length }),
    wish.attachments.length > 0 && l10n.getString('wishes-attachments-count', { count: wish.attachments.length }),
    wish.links.length > 0 && l10n.getString('wishes-links-count', { count: wish.links.length }),
  ].filter((text) => text !== false);

  return (
    <li
      className={styles.card}
      aria-label={wish.text}
      draggable={!arranging}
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
      <div>
        <Link as="button" id={openButtonId(wish.wishId)} className={styles.title} onClick={onOpen}>
          {wish.text}
        </Link>{' '}
        <Badge appearance="tint">{l10n.getString(kindMessageId(wish.kind))}</Badge>{' '}
        {wish.isReadyToSelect && (
          <Badge appearance="tint" color="success">
            {l10n.getString('wishes-ready-to-select')}
          </Badge>
        )}
      </div>
      <WishTimingText period={wish.period} duration={wish.duration} />
      <WishNoteExtract note={wish.note} />
      {destination !== undefined && (
        <Caption1>{l10n.getString('wishes-attached-to', { destination: destination.text })}</Caption1>
      )}
      {/* What its page holds, without showing any of it: the board stays easy to read. */}
      {holds.length > 0 && <Caption1>{holds.join(', ')}</Caption1>}
      <Caption1>{notedBy}</Caption1>
      <Caption1Strong>
        {l10n.getString(wish.opinions.length === 0 ? 'wishes-score-without-opinion' : 'wishes-score', {
          score: wish.score,
        })}
      </Caption1Strong>
      {wish.agreement !== undefined && (
        <Caption1>
          <WishAgreementText agreement={wish.agreement} messageId="wishes-agreement" />
        </Caption1>
      )}
      {wish.opinions.length > 0 && <WishOpinions opinions={wish.opinions} />}
      {wish.concerns.length > 0 && <WishConcerns concerns={wish.concerns} />}
      <div className={styles.actions}>
        <Button size="small" onClick={onGiveOpinion}>
          {l10n.getString(myOpinion(wish) === undefined ? 'wishes-opinion-give' : 'wishes-opinion-change')}
        </Button>
        <WishQuestionsButton wish={wish} size="small" onClick={onOpenQuestions} />
        <Menu positioning={{ autoSize: true }}>
          <MenuTrigger disableButtonEnhancement>
            <MenuButton size="small">{l10n.getString('wishes-more')}</MenuButton>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <WishMenuItems
                wish={wish}
                nextStatuses={nextStatuses}
                destinations={destinations}
                arranging={arranging}
                onArrange={onArrange}
                onMove={onMove}
                onDelete={onDelete}
              />
            </MenuList>
          </MenuPopover>
        </Menu>
      </div>
    </li>
  );
}
