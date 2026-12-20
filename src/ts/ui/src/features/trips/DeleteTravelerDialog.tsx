// Deletes a traveler of the user for good, after a warning that names the trips they will be taken out of (spec,
// "Supprimer", rule 3).
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Traveler } from '@voyager/grpc-client';

import { shownName, useDeleteTraveler, useTripsOfTraveler } from './api';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadFailure } from './LoadFailure';

export function DeleteTravelerDialog({
  traveler,
  onDone,
}: {
  readonly traveler: Traveler;
  readonly onDone: () => void;
}) {
  const { l10n } = useLocalization();
  const remove = useDeleteTraveler();
  const trips = useTripsOfTraveler(traveler.travelerId);

  return (
    <ConfirmDialog
      title={l10n.getString('trips-travelers-delete-title', { name: shownName(traveler) })}
      confirmLabel={l10n.getString('trips-delete')}
      pending={remove.isPending}
      // The warning names the trips of the traveler (spec, "Supprimer", rule 3): no deletion without them.
      confirmDisabled={trips.data === undefined}
      error={remove.error}
      onConfirm={() => {
        remove.mutate(traveler.travelerId, { onSuccess: onDone });
      }}
      onCancel={onDone}
    >
      <Body1 as="p">{l10n.getString('trips-travelers-delete-warning')}</Body1>
      {trips.isError && (
        <LoadFailure
          error={trips.error}
          onRetry={() => {
            void trips.refetch();
          }}
        />
      )}
      {trips.data !== undefined && trips.data.length > 0 && (
        <>
          <Body1 as="p">{l10n.getString('trips-travelers-delete-trips')}</Body1>
          <ul>
            {trips.data.map((trip) => (
              <li key={trip.tripId}>{trip.name}</li>
            ))}
          </ul>
        </>
      )}
    </ConfirmDialog>
  );
}
