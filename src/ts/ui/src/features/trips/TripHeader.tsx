// What stays above every stage of a trip: its name, its travelers and its settings (spec of the design, the path, rule 4).
import { Button, makeStyles, mergeClasses, Title1, tokens, useRestoreFocusTarget } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { Traveler, Trip } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import type { AmbienceChoice } from './ambienceChoice';
import { TravelerAvatar } from './TravelerAvatar';
import { TripSettings } from './TripSettings';
import { TripTravelers } from './TripTravelers';

/** How many avatars the button of the travelers shows; it counts them all. */
const SHOWN_AVATARS = 5;
const AVATAR_SIZE = 24;

const useStyles = makeStyles({
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
  },
  name: {
    flexGrow: 1,
    // A long name, without a space, breaks instead of widening the page.
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
  avatars: {
    display: 'flex',
    gap: tokens.spacingHorizontalXXS,
    marginInlineEnd: tokens.spacingHorizontalS,
  },
});

export interface TripHeaderProps {
  readonly trip: Trip;
  readonly travelers: readonly Traveler[];
  /** The ambience chosen in the settings and not saved. */
  readonly previewedAmbience: AmbienceChoice | undefined;
  readonly onPreviewAmbience: (ambience: AmbienceChoice | undefined) => void;
  readonly onDeleted: () => void;
}

export function TripHeader({ trip, travelers, previewedAmbience, onPreviewAmbience, onDeleted }: TripHeaderProps) {
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const [open, setOpen] = useState<'travelers' | 'settings'>();
  // Closing a panel gives the keyboard back to its button.
  const restoreFocusTarget = useRestoreFocusTarget();
  const close = () => {
    setOpen(undefined);
  };

  return (
    <div className={mergeClasses(styles.header, onBackdrop)}>
      <Title1 as="h1" className={styles.name}>
        {trip.name}
      </Title1>
      <Button
        {...restoreFocusTarget}
        shape="circular"
        onClick={() => {
          setOpen('travelers');
        }}
      >
        {travelers.length > 0 && (
          // The count says it all to a screen reader; the panel names them.
          <span className={styles.avatars} aria-hidden>
            {travelers.slice(0, SHOWN_AVATARS).map((traveler) => (
              <TravelerAvatar key={traveler.travelerId} traveler={traveler} size={AVATAR_SIZE} />
            ))}
          </span>
        )}
        {l10n.getString('trips-trips-traveler-count', { count: travelers.length })}
      </Button>
      <Button
        {...restoreFocusTarget}
        shape="circular"
        onClick={() => {
          setOpen('settings');
        }}
      >
        {l10n.getString('trips-trip-settings')}
      </Button>
      {open === 'travelers' && <TripTravelers trip={trip} travelers={travelers} onClose={close} />}
      {open === 'settings' && (
        <TripSettings
          trip={trip}
          previewedAmbience={previewedAmbience}
          onPreviewAmbience={onPreviewAmbience}
          onClose={close}
          onDeleted={onDeleted}
        />
      )}
    </div>
  );
}
