// Deletes a trip for good, after a warning; only its creator is offered it (spec, "Supprimer", rule 2).
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Trip } from '@voyager/grpc-client';

import { useDeleteTrip } from './api';
import { ConfirmDialog } from './ConfirmDialog';

export function DeleteTripDialog({
  trip,
  onDeleted,
  onCancel,
}: {
  readonly trip: Trip;
  readonly onDeleted: () => void;
  readonly onCancel: () => void;
}) {
  const { l10n } = useLocalization();
  const remove = useDeleteTrip();
  return (
    <ConfirmDialog
      title={l10n.getString('trips-trip-delete-title', { name: trip.name })}
      confirmLabel={l10n.getString('trips-delete')}
      pending={remove.isPending}
      error={remove.error}
      onConfirm={() => {
        remove.mutate(trip.tripId, { onSuccess: onDeleted });
      }}
      onCancel={onCancel}
    >
      <Body1 as="p">{l10n.getString('trips-trip-delete-warning')}</Body1>
    </ConfirmDialog>
  );
}
