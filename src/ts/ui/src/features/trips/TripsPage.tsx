// "Voyages": the home of the user's group, and the trip opened from it (specs of the trip and its travelers, the trip; of
// the home). The user works in their only group for now: choosing among several comes with the groups (spec, the trip,
// rule 2).
import { MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { useMyAccount } from './api';
import { GroupTrips } from './GroupTrips';
import { LoadFailure } from './LoadFailure';
import { useMarkTripOpened } from './openedTrips';
import { useTripsStyles } from './styles';
import { TripDetails } from './TripDetails';

export interface TripsPageProps {
  /** False behind another tab, where the page stays without giving the window its ambience. */
  readonly isShown?: boolean;
}

export function TripsPage({ isShown = true }: TripsPageProps) {
  const styles = useTripsStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const account = useMyAccount();
  const markOpened = useMarkTripOpened();
  // As the home knew it: its page reads it again.
  const [openTrip, setOpenTrip] = useState<Trip>();
  const groupId = account.data?.groups[0]?.groupId;

  if (openTrip !== undefined) {
    return (
      <TripDetails
        tripId={openTrip.tripId}
        knownAmbience={openTrip.ambience}
        isShown={isShown}
        onClose={() => {
          setOpenTrip(undefined);
        }}
      />
    );
  }
  if (groupId !== undefined) {
    return (
      <GroupTrips
        groupId={groupId}
        isShown={isShown}
        onOpen={(trip) => {
          markOpened(trip.tripId);
          setOpenTrip(trip);
        }}
      />
    );
  }
  return (
    <main className={styles.page}>
      {account.isPending && <Spinner className={onBackdrop} label={l10n.getString('trips-loading')} />}
      {account.isError && <LoadFailure error={account.error} onRetry={() => void account.refetch()} />}
      {account.data !== undefined && (
        <MessageBar intent="warning">
          <MessageBarBody>{l10n.getString('trips-no-group')}</MessageBarBody>
        </MessageBar>
      )}
    </main>
  );
}
