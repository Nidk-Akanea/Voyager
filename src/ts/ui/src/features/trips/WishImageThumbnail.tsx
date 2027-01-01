// The small version of an image of a wish, which opens the large one (spec docs/specs/projet-images-et-pieces-jointes.md,
// "Les images", rule 7).
import { Button, makeStyles, Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishImageSize, type Wish, type WishImage } from '@voyager/grpc-client';

import { useImageContent } from './wishImagesApi';

const useStyles = makeStyles({
  open: {
    width: '200px',
    height: '150px',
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
    <Button className={styles.open} aria-label={l10n.getString('wishes-image-open', { name })} onClick={onOpen}>
      {content.isPending && <Spinner size="tiny" />}
      {content.isError && l10n.getString('wishes-image-not-loaded')}
      {/* The button already says what it is. */}
      {content.data !== undefined && <img className={styles.image} src={content.data} alt="" />}
    </Button>
  );
}
