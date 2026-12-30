// Asks before a dialog or a panel closes with something that was not sent: a text typed, files being added, or what a form
// holds.
import { Body1, Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef } from 'react';

import { useTripsStyles } from './styles';

/** What would be lost. */
export type UnsentKind = 'text' | 'files' | 'text-and-files' | 'changes';

const MESSAGES = {
  text: { warning: 'wishes-unsent', stay: 'wishes-unsent-continue', leave: 'wishes-unsent-leave' },
  files: {
    warning: 'wishes-unsent-files',
    stay: 'wishes-unsent-files-continue',
    leave: 'wishes-unsent-files-leave',
  },
  'text-and-files': {
    warning: 'wishes-unsent-text-and-files',
    stay: 'wishes-unsent-files-continue',
    leave: 'wishes-unsent-files-leave',
  },
  changes: { warning: 'trips-unsent', stay: 'trips-unsent-continue', leave: 'trips-unsent-leave' },
} as const;

export interface UnsentWarningProps {
  readonly kind: UnsentKind;
  readonly onContinue: () => void;
  readonly onLeave: () => void;
}

export function UnsentWarning({ kind, onContinue, onLeave }: UnsentWarningProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const messages = MESSAGES[kind];
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    stay.current?.focus();
  }, []);
  return (
    <div role="group" aria-label={l10n.getString(messages.warning)}>
      <Body1 as="p">{l10n.getString(messages.warning)}</Body1>
      <div className={styles.row}>
        <Button ref={stay} appearance="primary" onClick={onContinue}>
          {l10n.getString(messages.stay)}
        </Button>
        <Button onClick={onLeave}>{l10n.getString(messages.leave)}</Button>
      </div>
    </div>
  );
}
