// The home of a group: the path of the moments and the posters of its trips, or the page that makes one (spec
// docs/specs/projet-accueil.md). A group without a trip starts on that page.
import { Button, LargeTitle, makeStyles, mergeClasses, Spinner, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { AddIcon } from '../../components/icons';
import { useTrips } from './api';
import { LoadFailure } from './LoadFailure';
import { NewTripPage } from './NewTripPage';
import { inOrderOfOpening, useOpenedTrips } from './openedTrips';
import { useTripsStyles } from './styles';
import { TripPhases } from './TripPhases';
import { TripPoster } from './TripPoster';

const useStyles = makeStyles({
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalM,
  },
  posters: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))',
    gap: tokens.spacingHorizontalL,
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
});

export interface GroupTripsProps {
  readonly groupId: string;
  /** False behind another tab. */
  readonly isShown: boolean;
  readonly onOpen: (trip: Trip) => void;
}

export function GroupTrips({ groupId, isShown, onOpen }: GroupTripsProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const home = useTrips(groupId);
  const opened = useOpenedTrips();
  // Why the page that makes a trip is open: the user asked for it, or the group had no trip.
  const [creation, setCreation] = useState<'asked' | 'no-trip'>();
  const comesBack = useRef(false);

  const isReady = home.data !== undefined && opened !== undefined;
  const hasTrips = home.data !== undefined && home.data.trips.length > 0;
  if (isReady && !hasTrips && creation === undefined) {
    // It then stays, even if another member creates the first trip: the user may be typing.
    setCreation('no-trip');
  }
  if (isReady && creation !== undefined) {
    return (
      <NewTripPage
        groupId={groupId}
        isShown={isShown}
        focusesName={creation === 'asked'}
        onCreated={onOpen}
        onBack={
          hasTrips
            ? () => {
                comesBack.current = true;
                setCreation(undefined);
              }
            : undefined
        }
      />
    );
  }

  const travelers = new Map(home.data?.travelers.map((traveler) => [traveler.travelerId, traveler]));
  const travelersOf = (trip: Trip) =>
    trip.travelerIds.map((id) => travelers.get(id)).filter((traveler) => traveler !== undefined);

  return (
    <main className={mergeClasses(shared.page, shared.widePage)}>
      <div className={mergeClasses(styles.header, onBackdrop)}>
        <LargeTitle as="h1">{l10n.getString('trips-trips-title')}</LargeTitle>
        {isReady && (
          <Button
            appearance="primary"
            shape="circular"
            size="large"
            icon={<AddIcon />}
            // Back from the page it opens: the keyboard goes on from there.
            ref={(button: HTMLButtonElement | null) => {
              if (button !== null && comesBack.current) {
                comesBack.current = false;
                button.focus();
              }
            }}
            onClick={() => {
              setCreation('asked');
            }}
          >
            {l10n.getString('trips-new')}
          </Button>
        )}
      </div>
      {home.isError && <LoadFailure error={home.error} onRetry={() => void home.refetch()} />}
      {!isReady && !home.isError && <Spinner className={onBackdrop} label={l10n.getString('trips-loading')} />}
      {isReady && (
        <>
          <TripPhases preparingCount={home.data.trips.length} />
          <ul className={styles.posters}>
            {inOrderOfOpening(home.data.trips, opened).map((trip) => (
              <li key={trip.tripId} aria-label={trip.name}>
                <TripPoster
                  trip={trip}
                  travelers={travelersOf(trip)}
                  awaitedOpinions={home.data.awaitedOpinions[trip.tripId] ?? 0}
                  onOpen={() => {
                    onOpen(trip);
                  }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
