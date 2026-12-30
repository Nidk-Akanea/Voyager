// An image of a wish, large: who added it and when, the next and the previous ones, also with the arrow keys, and what a
// member may do with it (spec docs/specs/projet-images-et-pieces-jointes.md, "Les images", rules 6 and 7).
import {
  Body1Strong,
  Button,
  Caption1,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Spinner,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, type KeyboardEvent } from 'react';

import { WishImageSize, type Wish, type WishImage } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { ItemRemovalConfirmation } from './ItemRemovalConfirmation';
import { ItemTextForm } from './ItemTextForm';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { useImageName } from './useImageName';
import { useWrittenBy } from './useWrittenBy';
import { useImageContent, type ImageDraft } from './wishImagesApi';

const MAXIMUM_HEIGHT = '60vh';

const useStyles = makeStyles({
  viewer: {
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

export interface WishImageViewerProps {
  readonly wish: Wish;
  /** The image as it was last known. */
  readonly image: WishImage;
  /** Another member removed it: there is nothing left to do with it but to come back. */
  readonly isGone: boolean;
  /** What the user is doing with it. */
  readonly draft: ImageDraft | undefined;
  readonly pending: boolean;
  /** The failure of its last change. */
  readonly error: unknown;
  readonly onShow: (image: WishImage) => void;
  readonly onBack: () => void;
  readonly onDraft: (draft: ImageDraft) => void;
  readonly onCancelDraft: () => void;
  /** Whether the caption holds something typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onCaption: (caption: string) => void;
  readonly onRemove: () => void;
}

export function WishImageViewer({
  wish,
  image,
  isGone,
  draft,
  pending,
  error,
  onShow,
  onBack,
  onDraft,
  onCancelDraft,
  onUnsentChange,
  onCaption,
  onRemove,
}: WishImageViewerProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const nameOf = useImageName();
  const content = useImageContent(wish.tripId, wish.wishId, image, WishImageSize.FULL);
  const viewer = useRef<HTMLDivElement>(null);

  const { images } = wish;
  const index = images.findIndex(({ imageId }) => imageId === image.imageId);
  const previous = index > 0 ? images[index - 1] : undefined;
  const next = index >= 0 ? images[index + 1] : undefined;
  const name = nameOf(image, images);

  // The focus comes here when the viewer opens, and when a form or the image it was in goes: the keys keep working.
  useEffect(() => {
    if ((draft === undefined || isGone) && viewer.current?.contains(document.activeElement) !== true) {
      viewer.current?.focus();
    }
  }, [draft, isGone]);
  // "Try again" goes when it is used. Whoever is elsewhere in the dialog stays there.
  useEffect(() => {
    if (document.activeElement === document.body) {
      viewer.current?.focus();
    }
  }, [content.status]);

  // One thing at a time: the caption being written stays with its image.
  const show = (other: WishImage | undefined) => {
    if (other !== undefined && draft === undefined && !pending) {
      onShow(other);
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
    <div
      ref={viewer}
      className={styles.viewer}
      role="group"
      aria-label={l10n.getString('wishes-image-viewer')}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {isGone ? (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{l10n.getString('wishes-refused-image-not-found')}</MessageBarBody>
        </MessageBar>
      ) : (
        <>
          {content.isPending && <Spinner className={styles.loading} label={l10n.getString('wishes-image-loading')} />}
          {content.isError && <LoadFailure error={content.error} onRetry={() => void content.refetch()} />}
          {content.data !== undefined && (
            <img className={styles.image} src={content.data} alt={name} width={image.width} height={image.height} />
          )}
          <div aria-live="polite">
            <Body1Strong as="p">{name}</Body1Strong>
          </div>
          <Caption1>
            {writtenBy({ isMe: image.addedByMe, name: image.authorName, writtenAt: image.addedAt, isEdited: false })}
          </Caption1>
          <FailureBar error={error} />
          {draft === 'caption' && (
            <ItemTextForm
              title={l10n.getString('wishes-image-caption-change')}
              label={l10n.getString('wishes-image-caption')}
              hint={l10n.getString('wishes-image-caption-hint')}
              text={image.caption}
              pending={pending}
              onUnsentChange={onUnsentChange}
              onSave={onCaption}
              onCancel={onCancelDraft}
            />
          )}
          {draft === 'remove' && (
            <ItemRemovalConfirmation
              warning={l10n.getString('wishes-image-remove-warning')}
              confirmLabel={l10n.getString('wishes-image-remove-confirm')}
              pending={pending}
              onConfirm={onRemove}
              onCancel={onCancelDraft}
            />
          )}
        </>
      )}
      {(draft === undefined || isGone) && (
        <div className={shared.row}>
          <Button size="small" onClick={onBack}>
            {l10n.getString('wishes-image-back')}
          </Button>
          {!isGone && (
            <>
              <Button
                size="small"
                disabledFocusable={previous === undefined}
                onClick={() => {
                  show(previous);
                }}
              >
                {l10n.getString('wishes-image-previous')}
              </Button>
              <Button
                size="small"
                disabledFocusable={next === undefined}
                onClick={() => {
                  show(next);
                }}
              >
                {l10n.getString('wishes-image-next')}
              </Button>
              <Button
                size="small"
                onClick={() => {
                  onDraft('caption');
                }}
              >
                {l10n.getString(image.caption === '' ? 'wishes-image-caption-add' : 'wishes-image-caption-change')}
              </Button>
              <Button
                size="small"
                onClick={() => {
                  onDraft('remove');
                }}
              >
                {l10n.getString('wishes-image-remove')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
