// The images of a wish: any member adds, describes and removes them, whatever the type and the status of the wish (spec
// docs/specs/projet-images-et-pieces-jointes.md). It shows their thumbnails, or one of them large.
import { makeStyles, mergeClasses, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { TripFileVolume, Wish, WishImage } from '@voyager/grpc-client';

import { AddImages } from './AddImages';
import { ImageUploadList } from './ImageUploadList';
import { useTripsStyles } from './styles';
import { useImageName } from './useImageName';
import { useImageUploads } from './useImageUploads';
import { useReturnToItem } from './useReturnToItem';
import { useChangeImage, type ImageDraft } from './wishImagesApi';
import { WishImageThumbnail } from './WishImageThumbnail';
import { WishImageViewer } from './WishImageViewer';
import { WishItemsDialog } from './WishItemsDialog';

const MEGABYTE = 1024 * 1024;

const useStyles = makeStyles({
  thumbnails: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalM,
  },
});

export interface WishImagesDialogProps {
  /** The wish as it is now: the dialog follows what the other members do. */
  readonly wish: Wish;
  /** What the files of the trip weigh; undefined until the board says so. */
  readonly fileVolume: TripFileVolume | undefined;
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishImagesDialog({ wish, fileVolume, readError, onReadAgain, onClose }: WishImagesDialogProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const nameOf = useImageName();
  const { uploads, add, retry, abandon } = useImageUploads(wish);
  // One change at a time, of the image shown.
  const change = useChangeImage(wish.tripId);
  // The image shown large, as it was then.
  const [opened, setOpened] = useState<WishImage>();
  const [draft, setDraft] = useState<ImageDraft>();
  // Whether a caption is typed and not sent. Not a state: only leaving needs it.
  const unsent = useRef(false);
  const { list, closeButton, returnTo } = useReturnToItem(wish.images);

  const shown = wish.images.find(({ imageId }) => imageId === opened?.imageId) ?? opened;
  // While the user removes it, it is no surprise.
  const isGone =
    shown !== undefined && !change.isPending && !wish.images.some(({ imageId }) => imageId === shown.imageId);
  const stopDraft = () => {
    unsent.current = false;
    setDraft(undefined);
  };
  const cancelDraft = () => {
    change.reset();
    stopDraft();
  };
  const show = (image: WishImage) => {
    // The failure of a change of another image has nothing to say about this one.
    change.reset();
    setOpened(image);
  };
  const back = (imageId: string) => {
    cancelDraft();
    setOpened(undefined);
    returnTo({ itemId: imageId });
  };
  return (
    <WishItemsDialog
      title={l10n.getString('wishes-images-title', { text: wish.text })}
      intro={l10n.getString('wishes-images-intro')}
      readError={readError}
      onReadAgain={onReadAgain}
      pending={change.isPending}
      hasUnsent={() => unsent.current && !isGone}
      hasFilesOnTheirWay={uploads.some(({ state }) => state !== 'failed')}
      wide={shown !== undefined}
      // With a caption being written, the dialog asks what to do with it.
      onStepBack={
        shown === undefined || (draft === 'caption' && !isGone)
          ? undefined
          : () => {
              if (draft === 'remove' && !isGone) {
                cancelDraft();
              } else {
                back(shown.imageId);
              }
            }
      }
      closeButton={closeButton}
      onStay={(element) => {
        returnTo({ element });
      }}
      onClose={onClose}
    >
      {fileVolume?.isNearlyFull === true && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>
            {l10n.getString('wishes-images-nearly-full', {
              used: Math.floor(Number(fileVolume.usedBytes) / MEGABYTE),
              maximum: Math.floor(Number(fileVolume.maximumBytes) / MEGABYTE),
            })}
          </MessageBarBody>
        </MessageBar>
      )}
      {shown !== undefined && (
        <WishImageViewer
          wish={wish}
          image={shown}
          isGone={isGone}
          draft={draft}
          pending={change.isPending}
          error={change.error}
          onShow={show}
          onBack={() => {
            back(shown.imageId);
          }}
          onDraft={(started) => {
            change.reset();
            setDraft(started);
          }}
          onCancelDraft={cancelDraft}
          onUnsentChange={(isUnsent) => {
            unsent.current = isUnsent;
          }}
          onCaption={(caption) => {
            if (!change.isPending) {
              change.mutate(
                { kind: 'caption', wishId: wish.wishId, imageId: shown.imageId, caption },
                { onSuccess: stopDraft },
              );
            }
          }}
          onRemove={() => {
            change.mutate(
              { kind: 'remove', wishId: wish.wishId, imageId: shown.imageId },
              {
                onSuccess: () => {
                  back(shown.imageId);
                },
              },
            );
          }}
        />
      )}
      {shown === undefined && wish.images.length > 0 && (
        <ul
          ref={list}
          className={mergeClasses(shared.list, styles.thumbnails)}
          aria-label={l10n.getString('wishes-images')}
        >
          {wish.images.map((image) => (
            <WishImageThumbnail
              key={image.imageId}
              wish={wish}
              image={image}
              name={nameOf(image, wish.images)}
              onOpen={() => {
                show(image);
              }}
            />
          ))}
        </ul>
      )}
      <ImageUploadList
        uploads={uploads}
        onRetry={retry}
        onAbandon={abandon}
        onFocusLost={() => {
          returnTo({});
        }}
      />
      {shown === undefined && <AddImages onAdd={add} />}
    </WishItemsDialog>
  );
}
