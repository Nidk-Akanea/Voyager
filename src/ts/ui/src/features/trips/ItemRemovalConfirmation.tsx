// Asks, in the item itself, before a member removes a link, an image, an attached file, a question or an answer.
import { Body1, Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef } from 'react';

import { useTripsStyles } from './styles';

export interface ItemRemovalConfirmationProps {
  readonly warning: string;
  readonly confirmLabel: string;
  readonly pending: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ItemRemovalConfirmation({
  warning,
  confirmLabel,
  pending,
  onConfirm,
  onCancel,
}: ItemRemovalConfirmationProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancel.current?.focus();
  }, []);

  return (
    <div>
      <Body1 as="p">{warning}</Body1>
      <div className={styles.row}>
        <Button size="small" disabledFocusable={pending} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button ref={cancel} size="small" disabledFocusable={pending} onClick={onCancel}>
          {l10n.getString('trips-cancel')}
        </Button>
      </div>
    </div>
  );
}
