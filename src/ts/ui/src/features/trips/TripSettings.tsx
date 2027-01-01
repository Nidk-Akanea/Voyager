// The settings of a trip: its name, its threshold of agreement, its ambience, and its deletion, which only its creator is
// offered (specs of the trip and its travelers, the trip, rules 3 and 4; of the draft; of the design, the path, rule 4).
import { Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import type { Trip } from '@voyager/grpc-client';

import { AgreementThresholdForm } from './AgreementThresholdForm';
import type { AmbienceChoice } from './ambienceChoice';
import { DeleteTripDialog } from './DeleteTripDialog';
import { RenameTripForm } from './RenameTripForm';
import { TripAmbienceForm } from './TripAmbienceForm';
import { TripPanel } from './TripPanel';

export interface TripSettingsProps {
  readonly trip: Trip;
  /** The ambience chosen in the settings and not saved. */
  readonly previewedAmbience: AmbienceChoice | undefined;
  readonly onPreviewAmbience: (ambience: AmbienceChoice | undefined) => void;
  readonly onClose: () => void;
  readonly onDeleted: () => void;
}

export function TripSettings({ trip, previewedAmbience, onPreviewAmbience, onClose, onDeleted }: TripSettingsProps) {
  const { l10n } = useLocalization();
  const [deleting, setDeleting] = useState(false);
  return (
    <TripPanel title={l10n.getString('trips-trip-settings-title')} onClose={onClose}>
      <RenameTripForm trip={trip} />
      <AgreementThresholdForm trip={trip} />
      <TripAmbienceForm trip={trip} preview={previewedAmbience} onPreview={onPreviewAmbience} />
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
