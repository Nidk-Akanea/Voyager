// "Mes voyageurs": the people the user declared, profile included; to declare, change and delete them (spec, the
// traveler).
import { Button, mergeClasses, Spinner, Title2 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { Traveler } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { useMyTravelers } from './api';
import { ChangeTravelerForm } from './ChangeTravelerForm';
import { DeclareTravelerForm } from './DeclareTravelerForm';
import { DeleteTravelerDialog } from './DeleteTravelerDialog';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { TravelerRow } from './TravelerRow';

/** What the page is doing on top of the list. */
type Action =
  | { readonly kind: 'declare' }
  | { readonly kind: 'change'; readonly traveler: Traveler }
  | { readonly kind: 'delete'; readonly traveler: Traveler };

export function TravelersPage() {
  const styles = useTripsStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const travelers = useMyTravelers();
  const [action, setAction] = useState<Action>();
  const close = () => {
    setAction(undefined);
  };

  return (
    <main className={styles.page}>
      <Title2 as="h1" className={onBackdrop}>
        {l10n.getString('trips-travelers-title')}
      </Title2>
      <div>
        <Button
          appearance="primary"
          onClick={() => {
            setAction({ kind: 'declare' });
          }}
        >
          {l10n.getString('trips-travelers-declare')}
        </Button>
      </div>
      {action?.kind === 'declare' && <DeclareTravelerForm onDone={close} />}
      {action?.kind === 'change' && (
        <ChangeTravelerForm key={action.traveler.travelerId} traveler={action.traveler} onDone={close} />
      )}
      {travelers.isPending && <Spinner className={onBackdrop} label={l10n.getString('trips-loading')} />}
      {travelers.isError && <LoadFailure error={travelers.error} onRetry={() => void travelers.refetch()} />}
      {travelers.data !== undefined && (
        <ul className={mergeClasses(styles.list, styles.card)}>
          {travelers.data.map((traveler) => (
            <TravelerRow
              key={traveler.travelerId}
              traveler={traveler}
              actions={
                <>
                  <Button
                    onClick={() => {
                      setAction({ kind: 'change', traveler });
                    }}
                  >
                    {l10n.getString('trips-change')}
                  </Button>
                  {/* The profile is never deleted, but with the account (spec, "Supprimer", rule 3). */}
                  {!traveler.isProfile && (
                    <Button
                      onClick={() => {
                        setAction({ kind: 'delete', traveler });
                      }}
                    >
                      {l10n.getString('trips-delete')}
                    </Button>
                  )}
                </>
              }
            />
          ))}
        </ul>
      )}
      {action?.kind === 'delete' && <DeleteTravelerDialog traveler={action.traveler} onDone={close} />}
    </main>
  );
}
