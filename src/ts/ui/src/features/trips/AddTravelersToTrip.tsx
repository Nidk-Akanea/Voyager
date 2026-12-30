// Adds travelers to a trip: one of the user's, or a new one, declared then added (spec, the trip, rule 4). Says first
// that the group will see them (spec, the traveler, rule 6).
import { Button, Field, MessageBar, MessageBarBody, Select } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { shownName, useAddTravelerToTrip, useMyTravelers } from './api';
import { FailureBar } from './FailureBar';
import { LoadFailure } from './LoadFailure';
import { NewTravelerInTrip } from './NewTravelerInTrip';
import { useTripsStyles } from './styles';
import { useTripPanelWork } from './tripPanelWork';

/** Adds a traveler of the user, or a new one. */
export function AddTravelersToTrip({ trip }: { readonly trip: Trip }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const myTravelers = useMyTravelers();
  const add = useAddTravelerToTrip();
  useTripPanelWork({ unsent: false, pending: add.isPending });
  const [chosen, setChosen] = useState('');
  const [addingNew, setAddingNew] = useState(false);
  const candidates = (myTravelers.data ?? []).filter((traveler) => !trip.travelerIds.includes(traveler.travelerId));
  const chosenId = candidates.some((traveler) => traveler.travelerId === chosen)
    ? chosen
    : (candidates[0]?.travelerId ?? '');

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (chosenId !== '') {
      add.mutate({ tripId: trip.tripId, travelerId: chosenId });
    }
  };

  return (
    <>
      <form onSubmit={submit}>
        <div className={styles.row}>
          <Field label={l10n.getString('trips-trip-add-traveler')}>
            <Select
              value={chosenId}
              disabled={candidates.length === 0}
              onChange={(_, data) => {
                setChosen(data.value);
              }}
            >
              {candidates.map((traveler) => (
                <option key={traveler.travelerId} value={traveler.travelerId}>
                  {shownName(traveler)}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" disabled={add.isPending || chosenId === ''}>
            {l10n.getString('trips-trip-add')}
          </Button>
          <Button
            onClick={() => {
              setAddingNew(true);
            }}
          >
            {l10n.getString('trips-trip-new-traveler')}
          </Button>
        </div>
      </form>
      <MessageBar intent="info">
        <MessageBarBody>{l10n.getString('trips-group-notice')}</MessageBarBody>
      </MessageBar>
      {myTravelers.isError && (
        <LoadFailure
          error={myTravelers.error}
          onRetry={() => {
            void myTravelers.refetch();
          }}
        />
      )}
      <FailureBar error={add.error} />
      {addingNew && (
        <NewTravelerInTrip
          tripId={trip.tripId}
          onDone={() => {
            setAddingNew(false);
          }}
        />
      )}
    </>
  );
}
