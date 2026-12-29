// The small version of an image of a wish, which opens the large one (spec docs/specs/projet-images-et-pieces-jointes.md,
// "Les images", rule 7).
import { Button, Caption1, makeStyles, Spinner, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishImageSize, type Wish, type WishImage } from '@voyager/grpc-client';

import { useImageContent } from './wishImagesApi';

const useStyles = makeStyles({
  item: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    width: '160px',
    overflowWrap: 'anywhere',
  },
  open: {
    width: '160px',
    height: '120px',
    padding: 0,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
});

export interface WishImageThumbnailProps {
  readonly wish: Wish;
  readonly image: WishImage;
  /** Its caption, or its place. */
  readonly name: string;
  readonly onOpen: () => void;
}

export function WishImageThumbnail({ wish, image, name, onOpen }: WishImageThumbnailProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const content = useImageContent(wish.tripId, wish.wishId, image, WishImageSize.THUMBNAIL);
  return (
    <li className={styles.item} aria-label={name} data-item-id={image.imageId} tabIndex={-1}>
      <Button className={styles.open} aria-label={l10n.getString('wishes-image-open', { name })} onClick={onOpen}>
        {content.isPending && <Spinner size="tiny" />}
        {content.isError && l10n.getString('wishes-image-not-loaded')}
        {/* The button already says what it is. */}
        {content.data !== undefined && <img className={styles.image} src={content.data} alt="" />}
      </Button>
      {image.caption !== '' && <Caption1 aria-hidden>{image.caption}</Caption1>}
    </li>
  );
}
