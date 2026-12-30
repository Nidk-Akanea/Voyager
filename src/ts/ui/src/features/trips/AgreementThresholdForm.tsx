// Changes the threshold of agreement of a trip: any member may, and the last change wins (spec of the draft, "L'accord
// du groupe", rule 3).
import { Button, Caption1, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useId, useState, type SyntheticEvent } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useTripPanelWork } from './tripPanelWork';
import { useChangeAgreementThreshold } from './wishesApi';

// What can be sent: a whole number, short enough for the int32 of the call. The server checks its range.
const WHOLE_NUMBER = /^\d{1,9}$/;

// Sent in place of anything else: the server refuses it, and its message asks for a whole number in the range.
const REFUSED_THRESHOLD = 0;

export function AgreementThresholdForm({ trip }: { readonly trip: Trip }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const change = useChangeAgreementThreshold(trip.tripId);
  const hintId = useId();
  // What the user typed; until then, the field follows what the server gives, changed by another member maybe.
  const [typed, setTyped] = useState<string>();
  const threshold = typed ?? String(trip.agreementThreshold);
  useTripPanelWork({ unsent: threshold !== String(trip.agreementThreshold), pending: change.isPending });

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    change.mutate(WHOLE_NUMBER.test(threshold) ? Number(threshold) : REFUSED_THRESHOLD, {
      onSuccess: () => {
        // What was typed while the change was sent stays.
        setTyped((now) => (now === typed ? undefined : now));
      },
    });
  };

  return (
    // The server checks the threshold, and its refusal is translated: not the browser.
    <form noValidate onSubmit={submit}>
      <div className={styles.row}>
        <Field label={l10n.getString('trips-trip-agreement-threshold')}>
          <Input
            type="number"
            min={1}
            max={100}
            step={1}
            value={threshold}
            contentAfter="%"
            aria-describedby={hintId}
            onChange={(_, data) => {
              setTyped(data.value);
            }}
          />
        </Field>
        <Button type="submit" disabled={change.isPending || threshold === String(trip.agreementThreshold)}>
          {l10n.getString('trips-trip-change-agreement-threshold')}
        </Button>
      </div>
      {/* Under the row, not in the field: it would widen it and push the button down. */}
      <Caption1 id={hintId}>{l10n.getString('trips-trip-agreement-threshold-hint')}</Caption1>
      <FailureBar error={change.error} />
    </form>
  );
}
