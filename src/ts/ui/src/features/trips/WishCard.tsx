// A wish on the board: its text, its type, whether it is ready to be selected, its period and duration, its note, its
// destination, who noted it, its score, how many members agree, what they think of it (spec of the board, "Le tableau",
// rule 3) and what holds them back, whether it has a position, how many links it has, and what a member may do with it.
import {
  Badge,
  Body1Strong,
  Button,
  Caption1,
  Caption1Strong,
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
import { startWishDrag } from './wishDrag';
import { WishAgreementText } from './WishAgreementText';
import { canHavePosition, canHaveTiming, kindMessageId } from './wishKinds';
import { WishConcerns } from './WishConcerns';
import { WishMenuItems, type WishMenuItemsProps } from './WishMenuItems';
import { WishOpinions } from './WishOpinions';
import { canHaveQuestions, myOpinion } from './wishStanding';
import { hasTiming } from './wishTiming';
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
    cursor: 'grab',
  },
  note: {
    whiteSpace: 'pre-line',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalXS,
  },
});

/** The id of the "Change" button of a wish, where the focus comes back once something was done with the wish. */
export function changeButtonId(wishId: string): string {
  return `wish-change-${wishId}`;
}

/** The destinations of the menu also name the one of the wish. */
export interface WishCardProps extends WishMenuItemsProps {
  /** The wish starts or stops being dragged. */
  readonly onDragChange: (dragging: boolean) => void;
  readonly onGiveOpinion: () => void;
  readonly onOpenQuestions: () => void;
  readonly onOpenPosition: () => void;
  readonly onOpenTiming: () => void;
  readonly onOpenLinks: () => void;
  readonly onChange: () => void;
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
  onOpenPosition,
  onOpenTiming,
  onOpenLinks,
  onChange,
  onDelete,
}: WishCardProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const notedBy = useNotedBy(wish);
  const destination = destinations.find((candidate) => candidate.wishId === wish.destinationId);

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
    >
      <div>
        <Body1Strong>{wish.text}</Body1Strong>{' '}
        <Badge appearance="tint">{l10n.getString(kindMessageId(wish.kind))}</Badge>{' '}
        {wish.isReadyToSelect && (
          <Badge appearance="tint" color="success">
            {l10n.getString('wishes-ready-to-select')}
          </Badge>
        )}
      </div>
      <WishTimingText period={wish.period} duration={wish.duration} />
      {wish.note !== '' && <Caption1 className={styles.note}>{wish.note}</Caption1>}
      {destination !== undefined && (
        <Caption1>{l10n.getString('wishes-attached-to', { destination: destination.text })}</Caption1>
      )}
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
        {(canHaveQuestions(wish) || wish.questions.length > 0) && (
          <Button size="small" onClick={onOpenQuestions}>
            {l10n.getString(wish.questions.length === 0 ? 'wishes-questions-none-yet' : 'wishes-questions-count', {
              count: wish.questions.length,
            })}
          </Button>
        )}
        {canHavePosition(wish.kind) && (
          <Button size="small" onClick={onOpenPosition}>
            {l10n.getString(wish.position === undefined ? 'wishes-position-none-yet' : 'wishes-position-see')}
          </Button>
        )}
        {canHaveTiming(wish.kind) && (
          <Button size="small" onClick={onOpenTiming}>
            {l10n.getString(hasTiming(wish) ? 'wishes-timing-change' : 'wishes-timing-none-yet')}
          </Button>
        )}
        <Button size="small" onClick={onOpenLinks}>
          {l10n.getString(wish.links.length === 0 ? 'wishes-links-none-yet' : 'wishes-links-count', {
            count: wish.links.length,
          })}
        </Button>
        <Button size="small" id={changeButtonId(wish.wishId)} onClick={onChange}>
          {l10n.getString('trips-change')}
        </Button>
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
