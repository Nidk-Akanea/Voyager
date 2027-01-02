// The name of a wish on its card, which opens its page: the star of a must-have before it, and three lines at most, more on
// hover and with the keyboard. What the card only shows by icons, its type and for whom it is a must-have, is read there
// too (spec docs/specs/projet-page-du-voyage.md, "Les cartes", rule 7, and "L'apparence", rule 1).
import { makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish } from '@voyager/grpc-client';

import { IsMustHaveIcon } from '../../components/icons';
import { useTripsStyles } from './styles';
import { giverOf, useMemberNames } from './useMemberName';
import { openButtonId } from './useReturnToWish';
import { kindMessageId } from './wishKinds';
import { mustHaveOpinions } from './wishStanding';

const NAME = 'voyager-wish-name';

const useStyles = makeStyles({
  title: {
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalXS,
    alignSelf: 'flex-start',
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    // The whole name. Two selectors: Griffel cuts ":is(a, b)" in two.
    [`&:hover .${NAME}, &:focus-visible .${NAME}`]: { WebkitLineClamp: 'none' },
  },
  name: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '3',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
  },
  star: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    // As high as a line of the name.
    height: '1lh',
  },
});

export interface WishCardTitleProps {
  readonly wish: Wish;
  readonly className?: string;
  readonly onOpen: () => void;
}

export function WishCardTitle({ wish, className, onOpen }: WishCardTitleProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const memberNames = useMemberNames();
  const mustHaves = mustHaveOpinions(wish);
  return (
    <Tooltip
      content={
        <>
          <div>{l10n.getString(kindMessageId(wish.kind))}</div>
          {mustHaves.length > 0 && (
            <div>{l10n.getString('wishes-must-have-for', { members: memberNames(mustHaves.map(giverOf)) })}</div>
          )}
        </>
      }
      relationship="description"
    >
      <button
        type="button"
        id={openButtonId(wish.wishId)}
        className={mergeClasses(shared.bareButton, styles.title, className)}
        onClick={onOpen}
      >
        {mustHaves.length > 0 && (
          <span className={styles.star}>
            <IsMustHaveIcon aria-hidden />
          </span>
        )}
        <span className={mergeClasses(NAME, styles.name)}>{wish.text}</span>
      </button>
    </Tooltip>
  );
}
