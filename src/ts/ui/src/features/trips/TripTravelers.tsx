// The travelers of a trip, in full: any member adds and takes out travelers (spec of the trip and its travelers, the trip,
// rules 3 and 4).
import { Body1, Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Traveler, Trip } from '@voyager/grpc-client';

import { AddTravelersToTrip } from './AddTravelersToTrip';
import { useRemoveTravelerFromTrip } from './api';
import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { TravelerRow } from './TravelerRow';
import { TripPanel } from './TripPanel';
import { useTripPanelWork } from './tripPanelWork';

export interface TripTravelersProps {
  readonly trip: Trip;
  readonly travelers: readonly Traveler[];
  readonly onClose: () => void;
}

export function TripTravelers({ trip, travelers, onClose }: TripTravelersProps) {
  const { l10n } = useLocalization();
  return (
    <TripPanel title={l10n.getString('trips-trip-travelers')} onClose={onClose}>
      <TravelersOfTrip trip={trip} travelers={travelers} />
      <AddTravelersToTrip trip={trip} />
    </TripPanel>
  );
}

// Apart from TripTravelers: only what is drawn inside the panel can tell it that a change is being sent.
function TravelersOfTrip({ trip, travelers }: Omit<TripTravelersProps, 'onClose'>) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const remove = useRemoveTravelerFromTrip();
  useTripPanelWork({ unsent: false, pending: remove.isPending });
  return (
    <>
      {travelers.length === 0 && <Body1>{l10n.getString('trips-trip-no-traveler')}</Body1>}
      <FailureBar error={remove.error} />
      <ul className={styles.list}>
        {travelers.map((traveler) => (
          <TravelerRow
            key={traveler.travelerId}
            traveler={traveler}
            actions={
              <Button
                disabled={remove.isPending}
                onClick={() => {
                  remove.mutate({ tripId: trip.tripId, travelerId: traveler.travelerId });
                }}
              >
                {l10n.getString('trips-trip-remove-traveler')}
              </Button>
            }
          />
        ))}
      </ul>
    </>
  );
}
