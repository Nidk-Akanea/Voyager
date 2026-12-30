// Renames a trip: any member may, and the last change wins (spec, the trip, rule 3).
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { useRenameTrip } from './api';
import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useTripPanelWork } from './tripPanelWork';

export function RenameTripForm({ trip }: { readonly trip: Trip }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const rename = useRenameTrip();
  // What the user typed; until then, the field follows the name the server gives, changed by another member maybe.
  const [typed, setTyped] = useState<string>();
  const name = typed ?? trip.name;
  useTripPanelWork({ unsent: name !== trip.name, pending: rename.isPending });

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    rename.mutate(
      { tripId: trip.tripId, name },
      {
        onSuccess: () => {
          setTyped(undefined);
        },
      },
    );
  };

  return (
    <form onSubmit={submit}>
      <div className={styles.row}>
        <Field label={l10n.getString('trips-trip-name')}>
          <Input
            value={name}
            onChange={(_, data) => {
              setTyped(data.value);
            }}
          />
        </Field>
        <Button type="submit" disabled={rename.isPending || name === trip.name}>
          {l10n.getString('trips-trip-rename')}
        </Button>
      </div>
      <FailureBar error={rename.error} />
    </form>
  );
}
