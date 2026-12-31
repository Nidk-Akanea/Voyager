// A trip: what stays above its stages, the path of the stages, and the view of the one on screen (specs of the trip and
// its travelers, the trip; of the design, "Le chemin des étapes"). Only the draft, with its wishes, has a view for now.
import { Button, mergeClasses, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import { useWindowAmbience, type Ambience } from '../../app/ambience/ambienceContext';
import { useTrip } from './api';
import { isTripNotFound } from './failures';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { TripHeader } from './TripHeader';
import { TripStages } from './TripStages';
import { TripWishes } from './TripWishes';

export interface TripDetailsProps {
  readonly tripId: string;
  /** False behind another tab. */
  readonly isShown: boolean;
  /** Goes back to the list of the trips. */
  readonly onClose: () => void;
}

export function TripDetails({ tripId, isShown, onClose }: TripDetailsProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const trip = useTrip(tripId);
  // Chosen in the settings and not saved: the user sees it, the others do not.
  const [previewedAmbience, setPreviewedAmbience] = useState<Ambience>();
  const isGone = trip.isError && isTripNotFound(trip.error);
  useWindowAmbience(isShown && !isGone ? (previewedAmbience ?? trip.data?.trip?.ambience) : undefined);

  const back = <Button onClick={onClose}>{l10n.getString('trips-back')}</Button>;

  // Deleted by another member while open: said plainly, without a technical error (spec, "Cas limites").
  if (isGone) {
    return (
      <main className={styles.page}>
        <div>{back}</div>
        <MessageBar intent="warning">
          <MessageBarBody>{l10n.getString('trips-refused-trip-not-found')}</MessageBarBody>
        </MessageBar>
      </main>
    );
  }

  return (
    <main className={mergeClasses(styles.page, styles.widePage)}>
      <div>{back}</div>
      {trip.isPending && <Spinner label={l10n.getString('trips-loading')} />}
      {trip.isError && <LoadFailure error={trip.error} onRetry={() => void trip.refetch()} />}
      {trip.data?.trip !== undefined && (
        <>
          <TripHeader
            trip={trip.data.trip}
            travelers={trip.data.travelers}
            previewedAmbience={previewedAmbience}
            onPreviewAmbience={setPreviewedAmbience}
            onDeleted={onClose}
          />
          <TripStages shown="draft" />
          <TripWishes tripId={tripId} />
        </>
      )}
    </main>
  );
}
