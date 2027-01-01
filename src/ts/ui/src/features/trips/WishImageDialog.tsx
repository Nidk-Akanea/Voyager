// An image of a wish, large: who added it and when, the next and the previous ones, also with the arrow keys (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les images", rules 6 and 7).
import {
  Body1Strong,
  Button,
  Caption1,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Spinner,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { KeyboardEvent } from 'react';

import { WishImageSize, type Wish, type WishImage } from '@voyager/grpc-client';

import { LoadFailure } from './LoadFailure';
import { useImageName } from './useImageName';
import { useWrittenBy } from './useWrittenBy';
import { useImageContent } from './wishImagesApi';

const MAXIMUM_HEIGHT = '60vh';

const useStyles = makeStyles({
  surface: {
    maxWidth: 'min(1200px, 95vw)',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    overflowWrap: 'anywhere',
  },
  // Keeps its place while the image loads.
  image: {
    display: 'block',
    maxWidth: '100%',
    maxHeight: MAXIMUM_HEIGHT,
    height: 'auto',
    marginInline: 'auto',
    objectFit: 'contain',
  },
  loading: {
    minHeight: '240px',
  },
});

export interface WishImageDialogProps {
  /** The wish as it is now. */
  readonly wish: Wish;
  readonly imageId: string;
  readonly onShow: (imageId: string) => void;
  readonly onClose: () => void;
}

export function WishImageDialog({ wish, imageId, onShow, onClose }: WishImageDialogProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const { images } = wish;
  const index = images.findIndex((image) => image.imageId === imageId);
  const image = images[index];
  const previous = index > 0 ? images[index - 1] : undefined;
  const next = index >= 0 ? images[index + 1] : undefined;

  const show = (other: WishImage | undefined) => {
    if (other !== undefined) {
      onShow(other.imageId);
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') {
      show(previous);
    } else if (event.key === 'ArrowRight') {
      show(next);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        onClose();
      }}
    >
      <DialogSurface className={styles.surface} onKeyDown={onKeyDown}>
        <DialogBody>
          <DialogTitle>{l10n.getString('wishes-images-title', { text: wish.text })}</DialogTitle>
          <DialogContent className={styles.content}>
            {image === undefined ? (
              <MessageBar intent="warning" layout="multiline">
                <MessageBarBody>{l10n.getString('wishes-refused-image-not-found')}</MessageBarBody>
              </MessageBar>
            ) : (
              <LargeImage key={imageId} wish={wish} image={image} />
            )}
          </DialogContent>
          <DialogActions>
            <Button
              disabledFocusable={previous === undefined}
              onClick={() => {
                show(previous);
              }}
            >
              {l10n.getString('wishes-image-previous')}
            </Button>
            <Button
              disabledFocusable={next === undefined}
              onClick={() => {
                show(next);
              }}
            >
              {l10n.getString('wishes-image-next')}
            </Button>
            <Button appearance="primary" onClick={onClose}>
              {l10n.getString('wishes-items-leave')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

function LargeImage({ wish, image }: { readonly wish: Wish; readonly image: WishImage }) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const nameOf = useImageName();
  const content = useImageContent(wish.tripId, wish.wishId, image, WishImageSize.FULL);
  const name = nameOf(image, wish.images);
  return (
    <>
      {content.isPending && <Spinner className={styles.loading} label={l10n.getString('wishes-image-loading')} />}
      {content.isError && <LoadFailure error={content.error} onRetry={() => void content.refetch()} />}
      {content.data !== undefined && (
        <img className={styles.image} src={content.data} alt={name} width={image.width} height={image.height} />
      )}
      <div role="status">
        <Body1Strong as="p">{name}</Body1Strong>
      </div>
      <Caption1>
        {writtenBy({ isMe: image.addedByMe, name: image.authorName, writtenAt: image.addedAt, isEdited: false })}
      </Caption1>
    </>
  );
}
