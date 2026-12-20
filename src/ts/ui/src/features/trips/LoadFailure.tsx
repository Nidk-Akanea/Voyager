// Says that what a screen shows could not be read, with "Try again".
import { Button, MessageBar, MessageBarActions, MessageBarBody } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { failureMessageId } from './failures';

export function LoadFailure({ error, onRetry }: { readonly error: unknown; readonly onRetry: () => void }) {
  const { l10n } = useLocalization();
  return (
    <MessageBar intent="error">
      <MessageBarBody>{l10n.getString(failureMessageId(error))}</MessageBarBody>
      <MessageBarActions>
        <Button onClick={onRetry}>{l10n.getString('app-retry')}</Button>
      </MessageBarActions>
    </MessageBar>
  );
}
