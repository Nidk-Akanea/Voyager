// Removes a picture of a trip for good, after a warning (spec docs/specs/projet-design-et-ambiance.md, "Une image à nous",
// rule 3).
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { ConfirmDialog } from './ConfirmDialog';
import { isPictureNotFound } from './failures';
import { useRemoveTripPicture } from './tripPicturesApi';

export interface RemoveTripPictureDialogProps {
  readonly tripId: string;
  readonly pictureId: string;
  readonly name: string;
  readonly onRemoved: () => void;
  readonly onCancel: () => void;
}

export function RemoveTripPictureDialog({
  tripId,
  pictureId,
  name,
  onRemoved,
  onCancel,
}: RemoveTripPictureDialogProps) {
  const { l10n } = useLocalization();
  const remove = useRemoveTripPicture(tripId);
  return (
    <ConfirmDialog
      title={l10n.getString('trips-picture-remove-title', { name })}
      confirmLabel={l10n.getString('trips-picture-remove')}
      pending={remove.isPending}
      error={remove.error}
      onConfirm={() => {
        remove.mutate(pictureId, {
          onSuccess: onRemoved,
          onError: (error) => {
            // Another member was faster: it is gone all the same.
            if (isPictureNotFound(error)) {
              onRemoved();
            }
          },
        });
      }}
      onCancel={onCancel}
    >
      <Body1 as="p">{l10n.getString('trips-picture-remove-warning')}</Body1>
    </ConfirmDialog>
  );
}
