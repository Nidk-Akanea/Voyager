// The settings of a trip: its name, its threshold of agreement, and its deletion, which only its creator is offered
// (specs of the trip and its travelers, the trip, rules 3 and 4; of the draft; of the design, the path, rule 4).
import { Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { AgreementThresholdForm } from './AgreementThresholdForm';
import { DeleteTripDialog } from './DeleteTripDialog';
import { RenameTripForm } from './RenameTripForm';
import { TripPanel } from './TripPanel';

export interface TripSettingsProps {
  readonly trip: Trip;
  readonly onClose: () => void;
  readonly onDeleted: () => void;
}

export function TripSettings({ trip, onClose, onDeleted }: TripSettingsProps) {
  const { l10n } = useLocalization();
  const [deleting, setDeleting] = useState(false);
  return (
    <TripPanel title={l10n.getString('trips-trip-settings-title')} onClose={onClose}>
      <RenameTripForm trip={trip} />
      <AgreementThresholdForm trip={trip} />
      {trip.createdByMe && (
        <div>
          <Button
            onClick={() => {
              setDeleting(true);
            }}
          >
            {l10n.getString('trips-trip-delete')}
          </Button>
        </div>
      )}
      {deleting && (
        <DeleteTripDialog
          trip={trip}
          onDeleted={onDeleted}
          onCancel={() => {
            setDeleting(false);
          }}
        />
      )}
    </TripPanel>
  );
}
