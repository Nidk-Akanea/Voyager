// Where a member adds a picture of their own to a trip (spec docs/specs/projet-design-et-ambiance.md, "Une image à nous",
// rules 1 and 2). It is there for the whole group at once, and chosen; only the choice waits for "Enregistrer".
import { Button, Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { ChooseFiles } from './ChooseFiles';
import { canRetry } from './failures';
import { FailureBar } from './FailureBar';
import { FilesNearlyFullWarning } from './FilesNearlyFullWarning';
import { newId } from './newId';
import { SHOWN_IMAGE_TYPES } from './prepareImage';
import { useTripPictures, type ChosenPicture, type useAddTripPicture } from './tripPicturesApi';

export interface AddTripPictureProps {
  readonly tripId: string;
  /** The addition, which the form waits for. */
  readonly add: ReturnType<typeof useAddTripPicture>;
  /** Nothing can be added now. */
  readonly isDisabled: boolean;
  readonly onAdded: (pictureId: string) => void;
}

export function AddTripPicture({ tripId, add, isDisabled, onAdded }: AddTripPictureProps) {
  const { l10n } = useLocalization();
  const list = useTripPictures(tripId);
  const send = (chosen: ChosenPicture) => {
    add.mutate(chosen, {
      onSuccess: () => {
        onAdded(chosen.pictureId);
      },
    });
  };
  return (
    <>
      <FilesNearlyFullWarning fileVolume={list.data?.fileVolume} />
      <ChooseFiles
        label={l10n.getString('trips-picture-add')}
        hint={l10n.getString('trips-picture-add-hint')}
        shownTypes={SHOWN_IMAGE_TYPES}
        isSingle
        isDisabled={isDisabled}
        onAdd={([chosen]) => {
          if (chosen !== undefined) {
            send({ pictureId: newId(), file: chosen.file });
          }
        }}
      />
      {add.isPending && <Spinner size="tiny" label={l10n.getString('trips-picture-adding')} />}
      <FailureBar error={add.error} />
      {add.isError && canRetry(add.error) && (
        <div>
          <Button
            disabledFocusable={isDisabled}
            onClick={() => {
              send(add.variables);
            }}
          >
            {l10n.getString('app-retry')}
          </Button>
        </div>
      )}
    </>
  );
}
