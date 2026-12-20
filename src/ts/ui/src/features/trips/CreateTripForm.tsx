// Creates a trip in a group: the user is its creator and its first traveler (spec, the trip, rule 4).
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import { useCreateTrip } from './api';
import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useCreationId } from './useCreationId';

export function CreateTripForm({ groupId }: { readonly groupId: string }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const create = useCreateTrip();
  const [name, setName] = useState('');
  const tripId = useCreationId();

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    create.mutate(
      { id: tripId.id, value: { groupId, name } },
      {
        onSuccess: () => {
          setName('');
          tripId.renew();
        },
        onError: tripId.renewIfTaken,
      },
    );
  };

  return (
    <form onSubmit={submit}>
      <div className={styles.row}>
        <Field label={l10n.getString('trips-trips-new-name')}>
          <Input
            value={name}
            onChange={(_, data) => {
              setName(data.value);
            }}
          />
        </Field>
        <Button appearance="primary" type="submit" disabled={create.isPending}>
          {l10n.getString('trips-trips-create')}
        </Button>
      </div>
      <FailureBar error={create.error} />
    </form>
  );
}
