// Declares a new traveler from a trip, then adds them to it: two calls (spec, the trip, rule 4).
import { useLocalization } from '@fluent/react';

import { useDeclareTravelerInTrip } from './api';
import { TravelerFormSection } from './TravelerFormSection';
import { useCreationId } from './useCreationId';

export function NewTravelerInTrip({ tripId, onDone }: { readonly tripId: string; readonly onDone: () => void }) {
  const { l10n } = useLocalization();
  const declare = useDeclareTravelerInTrip();
  const travelerId = useCreationId();
  return (
    <TravelerFormSection
      title={l10n.getString('trips-trip-new-traveler')}
      submitLabel={l10n.getString('trips-trip-declare-and-add')}
      showGroupNotice
      pending={declare.isPending}
      error={declare.error}
      onSubmit={(draft) => {
        declare.mutate(
          { id: travelerId.id, value: { tripId, draft } },
          { onSuccess: onDone, onError: travelerId.renewIfTaken },
        );
      }}
      onCancel={onDone}
    />
  );
}
