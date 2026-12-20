// The first screen on a server: the user creates their profile, with the name of their account suggested (spec, the
// traveler, rule 4).
import { Body1, Title2 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useCreateProfile } from './api';
import { useTripsStyles } from './styles';
import { TravelerEditor } from './TravelerEditor';
import { useCreationId } from './useCreationId';

export function CreateProfile({ suggestedName }: { readonly suggestedName: string }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const createProfile = useCreateProfile();
  // The same identifier each time the user sends the form again: a profile sent twice is created once. A profile
  // created after all (its answer was lost) shows once the travelers are read again, which opens the screens.
  const profileId = useCreationId();

  return (
    <main className={styles.page}>
      <Title2 as="h1">{l10n.getString('trips-profile-title')}</Title2>
      <Body1>{l10n.getString('trips-profile-intro')}</Body1>
      <TravelerEditor
        suggestedName={suggestedName}
        submitLabel={l10n.getString('trips-profile-create')}
        showGroupNotice
        pending={createProfile.isPending}
        error={createProfile.error}
        onSubmit={(draft) => {
          createProfile.mutate({ id: profileId.id, value: draft });
        }}
      />
    </main>
  );
}
