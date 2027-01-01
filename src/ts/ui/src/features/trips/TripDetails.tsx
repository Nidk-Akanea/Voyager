// A trip: what stays above its stages, the path of the stages, and the view of the one on screen (specs of the trip and
// its travelers, the trip; of the design, "Le chemin des étapes"). Only the draft, with its wishes, has a view for now.
import { Button, mergeClasses, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { TripAmbience } from '@voyager/grpc-client';

import { useWindowAmbience } from '../../app/ambience/ambienceContext';
import { useShownAmbience, type AmbienceChoice } from './ambienceChoice';
import { useTrip } from './api';
import { isTripNotFound } from './failures';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { TripHeader } from './TripHeader';
import { TripStages } from './TripStages';
import { TripWishes } from './TripWishes';
import type { LeaveWishPage } from './WishPage';

export interface TripDetailsProps {
  readonly tripId: string;
  /** The ambience of the trip as far as the screen before knew, until the trip is read. */
  readonly knownAmbience?: TripAmbience;
  /** False behind another tab. */
  readonly isShown: boolean;
  /** Goes back to the list of the trips. */
  readonly onClose: () => void;
}

export function TripDetails({ tripId, knownAmbience, isShown, onClose }: TripDetailsProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const trip = useTrip(tripId);
  // Chosen in the settings and not saved: the user sees it, the others do not.
  const [previewedAmbience, setPreviewedAmbience] = useState<AmbienceChoice>();
  const isGone = trip.isError && isTripNotFound(trip.error);
  const ambience = useShownAmbience(tripId, previewedAmbience ?? trip.data?.trip?.ambience ?? knownAmbience);
  useWindowAmbience(isShown && !isGone ? ambience : undefined);

  // The page of a wish asks what to do with what is not saved there.
  const leaveRequestRef = useRef<LeaveWishPage>(undefined);
  const leave = () => {
    if (leaveRequestRef.current === undefined) {
      onClose();
    } else {
      leaveRequestRef.current(onClose);
    }
  };
  const back = <Button onClick={leave}>{l10n.getString('trips-back')}</Button>;

  return (
    <main className={mergeClasses(styles.page, styles.widePage)}>
      <div>{back}</div>
      {trip.isPending && <Spinner label={l10n.getString('trips-loading')} />}
      {/* Deleted by another member while open: said plainly, without a technical error (spec, "Cas limites"). */}
      {isGone && (
        <MessageBar intent="warning">
          <MessageBarBody>{l10n.getString('trips-refused-trip-not-found')}</MessageBarBody>
        </MessageBar>
      )}
      {trip.isError && !isGone && <LoadFailure error={trip.error} onRetry={() => void trip.refetch()} />}
      {trip.data?.trip !== undefined && !isGone && (
        <>
          <TripHeader
            trip={trip.data.trip}
            travelers={trip.data.travelers}
            previewedAmbience={previewedAmbience}
            onPreviewAmbience={setPreviewedAmbience}
            onDeleted={onClose}
          />
          <TripStages shown="draft" />
        </>
      )}
      {trip.data?.trip !== undefined && (
        <TripWishes tripId={tripId} isTripGone={isGone} isShown={isShown} leaveRequestRef={leaveRequestRef} />
      )}
    </main>
  );
}
