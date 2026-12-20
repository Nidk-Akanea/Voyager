// Changes a traveler of the user: only their owner may (spec, the traveler, rule 2).
import { useLocalization } from '@fluent/react';

import type { Traveler } from '@voyager/grpc-client';

import { shownName, useUpdateTraveler } from './api';
import { TravelerFormSection } from './TravelerFormSection';

export function ChangeTravelerForm({ traveler, onDone }: { readonly traveler: Traveler; readonly onDone: () => void }) {
  const { l10n } = useLocalization();
  const update = useUpdateTraveler();
  return (
    <TravelerFormSection
      title={l10n.getString('trips-travelers-change', { name: shownName(traveler) })}
      traveler={traveler}
      submitLabel={l10n.getString('trips-save')}
      showGroupNotice={false}
      pending={update.isPending}
      error={update.error}
      onSubmit={(draft) => {
        update.mutate({ travelerId: traveler.travelerId, draft }, { onSuccess: onDone });
      }}
      onCancel={onDone}
    />
  );
}
