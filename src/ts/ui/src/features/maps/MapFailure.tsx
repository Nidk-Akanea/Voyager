// Says why there is no map, or why a search failed, with "Try again" when it can help.
import { Button, MessageBar, MessageBarActions, MessageBarBody } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { mapFailureMessageId } from './mapFailures';

export function MapFailure({ error, onRetry }: { readonly error: unknown; readonly onRetry?: () => void }) {
  const { l10n } = useLocalization();
  return (
    <MessageBar intent="warning" layout="multiline">
      <MessageBarBody>{l10n.getString(mapFailureMessageId(error))}</MessageBarBody>
      {onRetry !== undefined && (
        <MessageBarActions>
          <Button onClick={onRetry}>{l10n.getString('app-retry')}</Button>
        </MessageBarActions>
      )}
    </MessageBar>
  );
}
