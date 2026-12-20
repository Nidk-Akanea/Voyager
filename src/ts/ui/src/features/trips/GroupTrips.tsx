// The trips of a group, in the order they were created, with the form to create one.
import { Body1, Button, Caption1, makeStyles, Spinner, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useTrips } from './api';
import { CreateTripForm } from './CreateTripForm';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';

const useStyles = makeStyles({
  trip: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    paddingBlock: tokens.spacingVerticalS,
  },
  tripText: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
  },
});

export function GroupTrips({
  groupId,
  onOpen,
}: {
  readonly groupId: string;
  readonly onOpen: (tripId: string) => void;
}) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const trips = useTrips(groupId);

  return (
    <>
      <CreateTripForm groupId={groupId} />
      {trips.isPending && <Spinner label={l10n.getString('trips-loading')} />}
      {trips.isError && <LoadFailure error={trips.error} onRetry={() => void trips.refetch()} />}
      {trips.data?.length === 0 && <Body1>{l10n.getString('trips-trips-none')}</Body1>}
      {trips.data !== undefined && trips.data.length > 0 && (
        <ul className={shared.list}>
          {trips.data.map((trip) => (
            <li key={trip.tripId} className={styles.trip} aria-label={trip.name}>
              <div className={styles.tripText}>
                <Body1>{trip.name}</Body1>
                <Caption1>{l10n.getString('trips-trips-traveler-count', { count: trip.travelerIds.length })}</Caption1>
              </div>
              <Button
                onClick={() => {
                  onOpen(trip.tripId);
                }}
              >
                {l10n.getString('trips-open')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
