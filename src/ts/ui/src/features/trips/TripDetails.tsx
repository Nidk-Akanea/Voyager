// A trip: its name, its threshold of agreement, its travelers in full and its wishes; any member changes them, only its
// creator deletes it (spec of the trip and its travelers, the trip, rules 3 and 4; spec of the wishes; spec of the draft).
import { Body1, Button, mergeClasses, MessageBar, MessageBarBody, Spinner, Title2 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import { useRemoveTravelerFromTrip, useTrip } from './api';
import { AddTravelersToTrip } from './AddTravelersToTrip';
import { AgreementThresholdForm } from './AgreementThresholdForm';
import { DeleteTripDialog } from './DeleteTripDialog';
import { FailureBar } from './FailureBar';
import { isTripNotFound } from './failures';
import { LoadFailure } from './LoadFailure';
import { RenameTripForm } from './RenameTripForm';
import { useTripsStyles } from './styles';
import { TravelerRow } from './TravelerRow';
import { TripWishes } from './TripWishes';

export interface TripDetailsProps {
  readonly tripId: string;
  /** Goes back to the list of the trips. */
  readonly onClose: () => void;
}

export function TripDetails({ tripId, onClose }: TripDetailsProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const trip = useTrip(tripId);
  const removeTraveler = useRemoveTravelerFromTrip();
  const [deleting, setDeleting] = useState(false);

  const back = <Button onClick={onClose}>{l10n.getString('trips-back')}</Button>;

  // Deleted by another member while open: said plainly, without a technical error (spec, "Cas limites").
  if (trip.isError && isTripNotFound(trip.error)) {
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
          <div className={styles.content}>
            <Title2 as="h1">{trip.data.trip.name}</Title2>
            <RenameTripForm trip={trip.data.trip} />
            <AgreementThresholdForm trip={trip.data.trip} />
            {trip.data.trip.createdByMe && (
              <div>
                <Button
                  onClick={() => {
                    setDeleting(true);
                  }}
                >
                  {l10n.getString('trips-trip-delete')}
                </Button>
              </div>
            )}
            <Title2 as="h2">{l10n.getString('trips-trip-travelers')}</Title2>
            {trip.data.travelers.length === 0 && <Body1>{l10n.getString('trips-trip-no-traveler')}</Body1>}
            <FailureBar error={removeTraveler.error} />
            <ul className={styles.list}>
              {trip.data.travelers.map((traveler) => (
                <TravelerRow
                  key={traveler.travelerId}
                  traveler={traveler}
                  actions={
                    <Button
                      disabled={removeTraveler.isPending}
                      onClick={() => {
                        removeTraveler.mutate({ tripId, travelerId: traveler.travelerId });
                      }}
                    >
                      {l10n.getString('trips-trip-remove-traveler')}
                    </Button>
                  }
                />
              ))}
            </ul>
            <AddTravelersToTrip trip={trip.data.trip} />
          </div>
          <TripWishes tripId={tripId} />
          {deleting && (
            <DeleteTripDialog
              trip={trip.data.trip}
              onDeleted={onClose}
              onCancel={() => {
                setDeleting(false);
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
