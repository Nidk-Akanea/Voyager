// Declares a person the user travels with, after saying that the group will see them (spec, the traveler, rule 6).
import { useLocalization } from '@fluent/react';

import { useDeclareTraveler } from './api';
import { TravelerFormSection } from './TravelerFormSection';
import { useCreationId } from './useCreationId';

export function DeclareTravelerForm({ onDone }: { readonly onDone: () => void }) {
  const { l10n } = useLocalization();
  const declare = useDeclareTraveler();
  const travelerId = useCreationId();
  return (
    <TravelerFormSection
      title={l10n.getString('trips-travelers-declare')}
      submitLabel={l10n.getString('trips-save')}
      showGroupNotice
      pending={declare.isPending}
      error={declare.error}
      onSubmit={(draft) => {
        declare.mutate({ id: travelerId.id, value: draft }, { onSuccess: onDone, onError: travelerId.renewIfTaken });
      }}
      onCancel={onDone}
    />
  );
}
