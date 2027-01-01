// What stays above every stage of a trip: its name, its travelers and its settings (spec of the design, the path, rule 4;
// spec docs/specs/projet-page-du-voyage.md, "Le haut de la page"). The travelers and the settings are in panels.
import {
  Button,
  LargeTitle,
  makeStyles,
  mergeClasses,
  tokens,
  Tooltip,
  useRestoreFocusTarget,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { Traveler, Trip } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { SettingsIcon, TravelersIcon } from '../../components/icons';
import type { AmbienceChoice } from './ambienceChoice';
import { TravelerAvatar } from './TravelerAvatar';
import { TripSettings } from './TripSettings';
import { TripTravelers } from './TripTravelers';

/** How many avatars the button of the travelers shows; then how many more there are. */
const SHOWN_AVATARS = 5;
const AVATAR_SIZE = 24;

const useStyles = makeStyles({
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    flexGrow: 1,
    minWidth: 0,
  },
  name: {
    flexGrow: 1,
    // A long name, without a space, breaks instead of widening the page.
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
  travelers: {
    minWidth: 'auto',
  },
  avatars: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXXS,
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
  const travelerCount = l10n.getString('trips-trips-traveler-count', { count: travelers.length });

  return (
    <div className={mergeClasses(styles.header, onBackdrop)}>
      <LargeTitle as="h1" className={styles.name}>
        {trip.name}
      </LargeTitle>
      <Tooltip content={travelerCount} relationship="label">
        <Button
          {...restoreFocusTarget}
          shape="circular"
          size="large"
          className={styles.travelers}
          icon={travelers.length === 0 ? <TravelersIcon /> : undefined}
          onClick={() => {
            setOpen('travelers');
          }}
        >
          {travelers.length > 0 && (
            <span className={styles.avatars} aria-hidden>
              {travelers.slice(0, SHOWN_AVATARS).map((traveler) => (
                <TravelerAvatar key={traveler.travelerId} traveler={traveler} size={AVATAR_SIZE} />
              ))}
              {travelers.length > SHOWN_AVATARS &&
                l10n.getString('trips-more-travelers', { count: travelers.length - SHOWN_AVATARS })}
            </span>
          )}
        </Button>
      </Tooltip>
      <Tooltip content={l10n.getString('trips-trip-settings')} relationship="label">
        <Button
          {...restoreFocusTarget}
          shape="circular"
          size="large"
          icon={<SettingsIcon />}
          onClick={() => {
            setOpen('settings');
          }}
        />
      </Tooltip>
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
