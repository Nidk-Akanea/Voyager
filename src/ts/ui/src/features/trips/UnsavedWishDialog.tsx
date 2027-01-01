// Asks what to do with what is not saved on the page of a wish, before the user leaves it or closes the app (spec
// docs/specs/projet-design-et-ambiance.md, "La page d'une envie", rule 3).
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

export interface UnsavedWishDialogProps {
  readonly text: string;
  /** False when nothing can be saved any more: the wish is gone, or what was typed has no place left on it. */
  readonly canSave: boolean;
  readonly onSave: () => void;
  readonly onGiveUp: () => void;
  readonly onStay: () => void;
}

export function UnsavedWishDialog({ text, canSave, onSave, onGiveUp, onStay }: UnsavedWishDialogProps) {
  const { l10n } = useLocalization();
  return (
    <Dialog
      open
      modalType="alert"
      onOpenChange={() => {
        onStay();
      }}
    >
      <DialogSurface>
        <DialogBody>
          <DialogTitle>
            {l10n.getString(canSave ? 'wishes-page-leave-title' : 'wishes-page-leave-title-lost', { text })}
          </DialogTitle>
          <DialogContent>{l10n.getString('wishes-page-leave-warning')}</DialogContent>
          <DialogActions fluid>
            {canSave && (
              <Button appearance="primary" onClick={onSave}>
                {l10n.getString('trips-save')}
              </Button>
            )}
            <Button onClick={onGiveUp}>{l10n.getString('wishes-page-leave-give-up')}</Button>
            <Button onClick={onStay}>{l10n.getString('wishes-page-leave-stay')}</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
