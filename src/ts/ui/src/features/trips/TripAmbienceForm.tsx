// Chooses the image behind a trip and how visible it is, for the whole group: any member may, and the last change wins
// (spec of the design, "L'ambiance du voyage"). The window shows the choice at once; the others see it once it is saved.
import {
  Button,
  Caption1,
  Field,
  makeStyles,
  mergeClasses,
  Slider,
  Subtitle2,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useId, type SyntheticEvent } from 'react';

import type { Trip } from '@voyager/grpc-client';

import type { Ambience } from '../../app/ambience/ambienceContext';
import { BACKDROP_COLLECTION } from '../../app/ambience/backdropCollection';
import { useChangeTripAmbience } from './api';
import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useTripPanelWork } from './tripPanelWork';

const useStyles = makeStyles({
  gallery: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: tokens.spacingHorizontalS,
  },
  choice: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
    padding: tokens.spacingHorizontalXXS,
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    // Always there, so that nothing moves when the choice changes.
    border: `${tokens.strokeWidthThick} solid transparent`,
    // Windows' high contrast would draw it, and every image would look chosen.
    '@media (forced-colors: active)': { border: `${tokens.strokeWidthThick} solid Canvas` },
    ':focus-within': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
  },
  chosen: {
    border: `${tokens.strokeWidthThick} solid ${tokens.colorCompoundBrandStroke}`,
    '@media (forced-colors: active)': { border: `${tokens.strokeWidthThick} solid Highlight` },
  },
  // The browser still gives it the keyboard and tells it to screen readers.
  radio: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    opacity: 0,
    cursor: 'pointer',
  },
  thumbnail: {
    width: '100%',
    aspectRatio: '8 / 5',
    objectFit: 'cover',
    borderRadius: tokens.borderRadiusSmall,
  },
  ends: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalM,
  },
});

function isSameAmbience(one: Ambience, other: Ambience | undefined): boolean {
  return one.backdrop === other?.backdrop && one.presence === other.presence;
}

export interface TripAmbienceFormProps {
  readonly trip: Trip;
  /** What is chosen and not saved, which the window shows; undefined when nothing is. */
  readonly preview: Ambience | undefined;
  readonly onPreview: (ambience: Ambience | undefined) => void;
}

export function TripAmbienceForm({ trip, preview, onPreview }: TripAmbienceFormProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const change = useChangeTripAmbience(trip.tripId);
  const radioName = useId();
  const saved = trip.ambience;
  const shown = preview ?? saved;
  const isChanged = preview !== undefined && !isSameAmbience(preview, saved);
  useTripPanelWork({ unsent: isChanged, pending: change.isPending });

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

  const choose = (choice: Partial<Ambience>) => {
    // The one being sent stays on screen until the server answers.
    if (change.isPending) {
      return;
    }
    const chosen = { backdrop: shown.backdrop, presence: shown.presence, ...choice };
    // Back to what is saved: nothing is chosen any more, and a change by another member shows again.
    onPreview(isSameAmbience(chosen, saved) ? undefined : chosen);
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!isChanged || change.isPending) {
      return;
    }
    change.mutate(preview, {
      onSuccess: () => {
        onPreview(undefined);
      },
    });
  };

  return (
    <form className={shared.form} aria-label={l10n.getString('trips-ambience')} onSubmit={submit}>
      <Subtitle2 as="h3">{l10n.getString('trips-ambience')}</Subtitle2>
      <Caption1>{l10n.getString('trips-ambience-hint')}</Caption1>
      <div className={styles.gallery} role="radiogroup" aria-label={l10n.getString('trips-backdrop')}>
        {BACKDROP_COLLECTION.map((image) => {
          const isChosen = image.backdrop === shown.backdrop;
          return (
            <label key={image.backdrop} className={mergeClasses(styles.choice, isChosen && styles.chosen)}>
              <img className={styles.thumbnail} src={image.thumbnailUrl} alt="" />
              <Caption1>{l10n.getString(image.nameId)}</Caption1>
              <input
                className={styles.radio}
                type="radio"
                name={radioName}
                checked={isChosen}
                onChange={() => {
                  choose({ backdrop: image.backdrop });
                }}
              />
            </label>
          );
        })}
      </div>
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
        <Button appearance="primary" type="submit" disabledFocusable={!isChanged || change.isPending}>
          {l10n.getString('trips-save')}
        </Button>
        <Button
          disabledFocusable={!isChanged || change.isPending}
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
