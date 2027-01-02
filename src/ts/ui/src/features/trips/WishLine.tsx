// The card of a wish the group has not begun to work on, or has decided on: a line, with a small image or the icon of its
// type (spec docs/specs/projet-page-du-voyage.md, "Les cartes", rules 1 and 5).
import { Caption1, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishImageSize, WishStatus } from '@voyager/grpc-client';

import { HIGH_CONTRAST } from './styles';
import { useTileColors } from './useKindColors';
import { useWishDetail } from './useWishDetail';
import { useWishPicture } from './useWishPicture';
import type { WishCardContentProps } from './WishCard';
import { WishCardMenu } from './WishCardMenu';
import { WishCardTitle } from './WishCardTitle';
import { kindMessageId } from './wishKinds';
import { WishKindSign } from './WishKindSign';
import { WishMembers } from './WishMembers';
import { WishOpinionChoice } from './WishOpinionChoice';
import { myOpinion } from './wishStanding';

const useStyles = makeStyles({
  line: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalS,
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: '56px',
    height: '56px',
    overflow: 'hidden',
    borderRadius: tokens.borderRadius2XLarge,
    fontSize: tokens.fontSizeHero700,
  },
  image: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    // The icon does not show through a transparent image.
    backgroundColor: tokens.colorNeutralBackground1,
    // The icon is under it.
    [HIGH_CONTRAST]: { display: 'none' },
  },
  // One over the other: the icon until the image is there.
  layer: {
    gridArea: '1 / 1',
  },
  texts: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
  },
  choice: {
    gridColumn: '1 / -1',
    // Under the name when there is room.
    '@container (min-width: 280px)': { gridColumn: '2 / -1' },
  },
});

export function WishLine({ wish, destinations, onOpen, opinion, menu }: WishCardContentProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [ref, picture] = useWishPicture<HTMLDivElement>(wish, WishImageSize.THUMBNAIL);
  const colors = useTileColors(wish.kind);
  const detail = useWishDetail(wish, destinations);
  const isNew = wish.status === WishStatus.NEW;
  const hasMyOpinion = myOpinion(wish) !== undefined;

  return (
    <div className={styles.line}>
      {/* Inaccessible: the name of the wish gives it to the keyboard and to screen readers. */}
      <Tooltip content={l10n.getString(kindMessageId(wish.kind))} relationship="inaccessible">
        <div ref={ref} className={mergeClasses(styles.tile, colors)}>
          <WishKindSign kind={wish.kind} className={styles.layer} />
          {picture.url !== undefined && (
            <img
              className={mergeClasses(styles.layer, styles.image)}
              src={picture.url}
              alt=""
              draggable={false}
              onError={picture.onError}
            />
          )}
        </div>
      </Tooltip>
      <div className={styles.texts}>
        <WishCardTitle wish={wish} onOpen={onOpen} />
        {detail !== '' && <Caption1>{detail}</Caption1>}
        {isNew && hasMyOpinion && wish.agreement !== undefined && (
          <WishMembers agreement={wish.agreement} size={24} onClick={onOpen} />
        )}
      </div>
      <WishCardMenu {...menu} />
      {isNew && !hasMyOpinion && <WishOpinionChoice {...opinion} wish={wish} className={styles.choice} />}
    </div>
  );
}
