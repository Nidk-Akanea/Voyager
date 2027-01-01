// The images of a wish, on its page: any member adds, describes and removes them, and sees them large (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les images").
import { Caption1, Field, Input, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useCallback, useState } from 'react';

import type { TripFileVolume } from '@voyager/grpc-client';

import { AddImages } from './AddImages';
import { FilesNearlyFullWarning } from './FilesNearlyFullWarning';
import { LostItemEdits } from './LostItemEdits';
import { RemoveItemButton } from './RemoveItemButton';
import { StagedFileList } from './StagedFileList';
import { useTripsStyles } from './styles';
import { useImageName } from './useImageName';
import type { ChosenFile } from './useStagedFiles';
import type { WishPageWork } from './useWishPage';
import { isToBeRemoved } from './wishEdits';
import { WishImageDialog } from './WishImageDialog';
import { WishImageThumbnail } from './WishImageThumbnail';
import { WishItemPart } from './WishPart';

const useStyles = makeStyles({
  thumbnails: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalL,
  },
  item: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    width: '200px',
    overflowWrap: 'anywhere',
  },
  removed: { opacity: 0.5 },
});

export interface WishImagesFieldsProps {
  readonly work: WishPageWork;
  /** What the files of the trip weigh; undefined until the board says so. */
  readonly fileVolume: TripFileVolume | undefined;
  /** False behind another tab. */
  readonly isShown: boolean;
}

export function WishImagesFields({ work, fileVolume, isShown }: WishImagesFieldsProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const nameOf = useImageName();
  const { wish, edits, files, isSaving } = work;
  const { add } = files;
  const addImages = useCallback(
    (chosen: readonly ChosenFile[]) => {
      add('image', chosen);
    },
    [add],
  );
  // The image shown large; empty for none.
  const [openedId, setOpenedId] = useState('');

  return (
    <>
      <Caption1>{l10n.getString('wishes-images-intro')}</Caption1>
      <FilesNearlyFullWarning fileVolume={fileVolume} />
      <LostItemEdits work={work} kind="images" />
      {wish.images.length > 0 && (
        <ul className={mergeClasses(shared.list, styles.thumbnails)} aria-label={l10n.getString('wishes-images')}>
          {wish.images.map((image) => {
            const { imageId, caption } = image;
            const isRemoved = isToBeRemoved(edits, 'images', imageId);
            const name = nameOf(image, wish.images);
            return (
              <li key={imageId} className={styles.item} aria-label={name}>
                <div className={isRemoved ? styles.removed : undefined}>
                  <WishImageThumbnail
                    wish={wish}
                    image={image}
                    name={name}
                    onOpen={() => {
                      setOpenedId(imageId);
                    }}
                  />
                </div>
                <WishItemPart work={work} kind="images" id={imageId} now={caption === '' ? undefined : caption}>
                  {!isRemoved && (
                    <Field label={l10n.getString('wishes-image-caption')}>
                      <Input
                        value={edits.items.images.get(imageId)?.wanted ?? caption}
                        onChange={(_, { value }) => {
                          work.editItem('images', imageId, value);
                        }}
                      />
                    </Field>
                  )}
                </WishItemPart>
                <RemoveItemButton
                  work={work}
                  kind="images"
                  id={imageId}
                  removeLabel={l10n.getString('wishes-image-remove')}
                />
              </li>
            );
          })}
        </ul>
      )}
      {wish.images.length > 0 && <Caption1>{l10n.getString('wishes-image-caption-hint')}</Caption1>}
      <StagedFileList work={work} kind="image" label={l10n.getString('wishes-images-uploads')} />
      <AddImages canPaste={isShown && !isSaving} onAdd={addImages} />
      {openedId !== '' && (
        <WishImageDialog
          wish={wish}
          imageId={openedId}
          onShow={setOpenedId}
          onClose={() => {
            setOpenedId('');
          }}
        />
      )}
    </>
  );
}
