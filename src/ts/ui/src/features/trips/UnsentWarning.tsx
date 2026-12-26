// Asks before a dialog closes with something typed that was not sent.
import { Body1, Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef } from 'react';

import { useTripsStyles } from './styles';

export interface UnsentWarningProps {
  readonly onContinue: () => void;
  readonly onLeave: () => void;
}

export function UnsentWarning({ onContinue, onLeave }: UnsentWarningProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    stay.current?.focus();
  }, []);
  return (
    <div role="group" aria-label={l10n.getString('wishes-unsent')}>
      <Body1 as="p">{l10n.getString('wishes-unsent')}</Body1>
      <div className={styles.row}>
        <Button ref={stay} appearance="primary" onClick={onContinue}>
          {l10n.getString('wishes-unsent-continue')}
        </Button>
        <Button onClick={onLeave}>{l10n.getString('wishes-unsent-leave')}</Button>
      </div>
    </div>
  );
}
