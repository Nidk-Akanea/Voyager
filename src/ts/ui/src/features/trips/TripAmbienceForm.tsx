// Chooses the image behind a trip and how visible it is, for the whole group: any member may, and the last change wins
// (spec of the design, "L'ambiance du voyage"). The window shows the choice at once; the others see it once it is saved.
import { Button, Caption1, Field, makeStyles, Slider, Subtitle2, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useId, type SyntheticEvent } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { BACKDROP_COLLECTION } from '../../app/ambience/backdropCollection';
import { AddTripPicture } from './AddTripPicture';
import { collectionChoice, isSameChoice, type AmbienceChoice } from './ambienceChoice';
import { useChangeTripAmbience } from './api';
import { BackdropChoice, BackdropGallery } from './BackdropChoice';
import { isPictureNotFound } from './failures';
import { FailureBar } from './FailureBar';
import { pictureChoice } from './pictureChoice';
import { useTripsStyles } from './styles';
import { useTripPanelWork } from './tripPanelWork';
import { TripPictureChoices } from './TripPictureChoices';
import { useAddTripPicture } from './tripPicturesApi';

const useStyles = makeStyles({
  ends: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalM,
  },
});

export interface TripAmbienceFormProps {
  readonly trip: Trip;
  /** What is chosen and not saved, which the window shows; undefined when nothing is. */
  readonly preview: AmbienceChoice | undefined;
  readonly onPreview: (ambience: AmbienceChoice | undefined) => void;
}

export function TripAmbienceForm({ trip, preview, onPreview }: TripAmbienceFormProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const change = useChangeTripAmbience(trip.tripId);
  const add = useAddTripPicture(trip.tripId);
  // What is being sent stays on screen until the server answers, and a picture being added is chosen once it is there:
  // nothing else changes meanwhile.
  const isBusy = change.isPending || add.isPending;
  const radioName = useId();
  const saved = trip.ambience;
  const shown = preview ?? saved;
  const isChanged = preview !== undefined && !isSameChoice(preview, saved);
  const canSave = isChanged && !isBusy;
  useTripPanelWork({ unsent: isChanged, pending: isBusy });

  // Leaving the settings gives up what was not saved.
  useEffect(
    () => () => {
      onPreview(undefined);
    },
    [onPreview],
  );

  if (shown === undefined) {
    // An older server, which knows nothing of the ambience.
    return null;
  }

  const showChoice = (choice: Partial<AmbienceChoice>) => {
    const chosen = {
      backdrop: shown.backdrop,
      pictureId: shown.pictureId,
      presence: shown.presence,
      ...choice,
    };
    // Back to what is saved: nothing is chosen any more, and a change by another member shows again.
    onPreview(isSameChoice(chosen, saved) ? undefined : chosen);
  };
  const choose = (choice: Partial<AmbienceChoice>) => {
    if (!isBusy) {
      showChoice(choice);
    }
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!canSave) {
      return;
    }
    change.mutate(preview, {
      onSuccess: () => {
        onPreview(undefined);
      },
      onError: (error) => {
        // Another member removed the picture: it can no longer be chosen.
        if (isPictureNotFound(error)) {
          onPreview(undefined);
        }
      },
    });
  };

  return (
    <form className={shared.form} aria-label={l10n.getString('trips-ambience')} onSubmit={submit}>
      <Subtitle2 as="h3">{l10n.getString('trips-ambience')}</Subtitle2>
      <Caption1>{l10n.getString('trips-ambience-hint')}</Caption1>
      <div className={shared.form} role="radiogroup" aria-label={l10n.getString('trips-backdrop')}>
        <BackdropGallery>
          {BACKDROP_COLLECTION.map((image) => (
            <BackdropChoice
              key={image.id}
              name={l10n.getString(image.id)}
              thumbnailUrl={image.thumbnailUrl}
              radioName={radioName}
              isChosen={shown.pictureId === '' && image.backdrop === shown.backdrop}
              onChoose={() => {
                choose(collectionChoice(image.backdrop));
              }}
            />
          ))}
        </BackdropGallery>
        <TripPictureChoices
          tripId={trip.tripId}
          radioName={radioName}
          chosenId={shown.pictureId}
          onChoose={(pictureId) => {
            choose(pictureChoice(pictureId));
          }}
          onRemoved={(pictureId) => {
            if (preview?.pictureId === pictureId) {
              onPreview(undefined);
            }
          }}
        />
      </div>
      <AddTripPicture
        tripId={trip.tripId}
        add={add}
        isDisabled={isBusy}
        onAdded={(pictureId) => {
          showChoice(pictureChoice(pictureId));
        }}
      />
      <Field label={l10n.getString('trips-backdrop-presence', { presence: shown.presence })}>
        <Slider
          min={0}
          max={100}
          value={shown.presence}
          aria-valuetext={l10n.getString('trips-backdrop-presence-value', { presence: shown.presence })}
          onChange={(_, data) => {
            choose({ presence: data.value });
          }}
        />
      </Field>
      <div className={styles.ends} aria-hidden>
        <Caption1>{l10n.getString('trips-backdrop-presence-least')}</Caption1>
        <Caption1>{l10n.getString('trips-backdrop-presence-most')}</Caption1>
      </div>
      <div className={shared.row}>
        <Button appearance="primary" type="submit" disabledFocusable={!canSave}>
          {l10n.getString('trips-save')}
        </Button>
        <Button
          disabledFocusable={!canSave}
          onClick={() => {
            onPreview(undefined);
            change.reset();
          }}
        >
          {l10n.getString('trips-cancel')}
        </Button>
      </div>
      <FailureBar error={change.error} />
    </form>
  );
}
