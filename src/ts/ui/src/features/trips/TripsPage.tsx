// "Voyages": the trips of the user's group, to create and open them (spec, the trip). The user works in their only group
// for now: choosing among several comes with the groups (spec, the trip, rule 2).
import { MessageBar, MessageBarBody, Spinner, Title2 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import { useMyAccount } from './api';
import { GroupTrips } from './GroupTrips';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { TripDetails } from './TripDetails';

export interface TripsPageProps {
  /** False behind another tab, where the page stays without giving the window its ambience. */
  readonly isShown?: boolean;
}

export function TripsPage({ isShown = true }: TripsPageProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const account = useMyAccount();
  const [openTripId, setOpenTripId] = useState<string>();
  const groupId = account.data?.groups[0]?.groupId;

  if (openTripId !== undefined) {
    return (
      <TripDetails
        tripId={openTripId}
        isShown={isShown}
        onClose={() => {
          setOpenTripId(undefined);
        }}
      />
    );
  }

  return (
    <main className={styles.page}>
      <Title2 as="h1">{l10n.getString('trips-trips-title')}</Title2>
      {account.isPending && <Spinner label={l10n.getString('trips-loading')} />}
      {account.isError && <LoadFailure error={account.error} onRetry={() => void account.refetch()} />}
      {account.data !== undefined && groupId === undefined && (
        <MessageBar intent="warning">
          <MessageBarBody>{l10n.getString('trips-no-group')}</MessageBarBody>
        </MessageBar>
      )}
      {groupId !== undefined && <GroupTrips groupId={groupId} onOpen={setOpenTripId} />}
    </main>
  );
}
