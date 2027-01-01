// The pictures the group added to a trip, to choose one as its background or remove one (spec
// docs/specs/projet-design-et-ambiance.md, "Une image à nous"). Removing is for the whole group, at once; only the choice
// waits for "Enregistrer".
import { Button, Caption1Strong, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import { WishImageSize } from '@voyager/grpc-client';

import { BackdropChoice, BackdropGallery, type BackdropChoiceProps } from './BackdropChoice';
import { FailureBar } from './FailureBar';
import { RemoveTripPictureDialog } from './RemoveTripPictureDialog';
import { useTripPictureContent, useTripPictures } from './tripPicturesApi';

const useStyles = makeStyles({
  picture: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
  },
});

interface TripPictureChoiceProps extends Omit<BackdropChoiceProps, 'thumbnailUrl'> {
  readonly tripId: string;
  readonly pictureId: string;
  readonly onRemove: () => void;
}

function TripPictureChoice({ tripId, pictureId, name, onRemove, ...choice }: TripPictureChoiceProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const thumbnail = useTripPictureContent(tripId, pictureId, WishImageSize.THUMBNAIL);
  return (
    <div className={styles.picture}>
      <BackdropChoice name={name} thumbnailUrl={thumbnail.data} {...choice} />
      <Button size="small" aria-label={l10n.getString('trips-picture-remove-named', { name })} onClick={onRemove}>
        {l10n.getString('trips-picture-remove')}
      </Button>
    </div>
  );
}

export interface TripPictureChoicesProps {
  readonly tripId: string;
  readonly radioName: string;
  /** The picture chosen; empty for an image of the collection. */
  readonly chosenId: string;
  readonly onChoose: (pictureId: string) => void;
  /** A picture is gone for good. */
  readonly onRemoved: (pictureId: string) => void;
}

export function TripPictureChoices({ tripId, radioName, chosenId, onChoose, onRemoved }: TripPictureChoicesProps) {
  const { l10n } = useLocalization();
  const list = useTripPictures(tripId);
  const [removing, setRemoving] = useState<{ readonly id: string; readonly name: string }>();

  const pictures = list.data?.pictures ?? [];
  return (
    <>
      {pictures.length > 0 && (
        <>
          <Caption1Strong>{l10n.getString('trips-pictures')}</Caption1Strong>
          <BackdropGallery>
            {pictures.map(({ pictureId }, index) => {
              const name = l10n.getString('trips-picture-name', { index: index + 1 });
              return (
                <TripPictureChoice
                  key={pictureId}
                  tripId={tripId}
                  pictureId={pictureId}
                  name={name}
                  radioName={radioName}
                  isChosen={pictureId === chosenId}
                  onChoose={() => {
                    onChoose(pictureId);
                  }}
                  onRemove={() => {
                    setRemoving({ id: pictureId, name });
                  }}
                />
              );
            })}
          </BackdropGallery>
        </>
      )}
      <FailureBar error={list.error} />
      {removing !== undefined && (
        <RemoveTripPictureDialog
          tripId={tripId}
          pictureId={removing.id}
          name={removing.name}
          onRemoved={() => {
            setRemoving(undefined);
            onRemoved(removing.id);
          }}
          onCancel={() => {
            setRemoving(undefined);
          }}
        />
      )}
    </>
  );
}
