// Asks before something the user may regret: a deletion, which is final, or the rejection of a must-have.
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
import type { ReactNode } from 'react';

import { FailureBar } from './FailureBar';

export interface ConfirmDialogProps {
  readonly title: string;
  readonly confirmLabel: string;
  /** While the confirmed action runs: both buttons wait. */
  readonly pending: boolean;
  /** The action cannot be confirmed yet, such as while what the warning names is read; "Cancel" stays available. */
  readonly confirmDisabled?: boolean;
  /** The failure of the last attempt, shown in the dialog. */
  readonly error: unknown;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly children: ReactNode;
}

export function ConfirmDialog({
  title,
  confirmLabel,
  pending,
  confirmDisabled = false,
  error,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const { l10n } = useLocalization();
  return (
    <Dialog
      open
      modalType="alert"
      onOpenChange={(_, data) => {
        // Once sent, the action is done: leaving would look like a cancellation, and hide its failure.
        if (!data.open && !pending) {
          onCancel();
        }
      }}
    >
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>
            {children}
            <FailureBar error={error} />
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={pending || confirmDisabled} onClick={onConfirm}>
              {confirmLabel}
            </Button>
            <Button disabled={pending} onClick={onCancel}>
              {l10n.getString('trips-cancel')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
