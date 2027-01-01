// Asks the user to create their profile at their first connection to a server, before the trips and the travelers
// (spec, the traveler, rule 4). The name of the account is suggested, and the two are not linked.
import { Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { ReactNode } from 'react';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { useMyAccount, useMyTravelers } from './api';
import { CreateProfile } from './CreateProfile';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';

/** Draws its children once the user has a profile on the server. */
export function ProfileGate({ children }: { readonly children: ReactNode }) {
  const styles = useTripsStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const account = useMyAccount();
  const travelers = useMyTravelers();

  // What is known stays on screen when reading it again fails: the user may be filling in a form below.
  const isKnown = account.data !== undefined && travelers.data !== undefined;
  if (!isKnown && (account.isError || travelers.isError)) {
    return (
      <main className={styles.page}>
        <LoadFailure
          error={account.error ?? travelers.error}
          onRetry={() => {
            void account.refetch();
            void travelers.refetch();
          }}
        />
      </main>
    );
  }
  if (!isKnown) {
    return (
      <main className={styles.page}>
        <Spinner className={onBackdrop} label={l10n.getString('trips-loading')} />
      </main>
    );
  }
  if (travelers.data.some((traveler) => traveler.isProfile)) {
    return children;
  }
  return <CreateProfile suggestedName={account.data.displayName} />;
}
