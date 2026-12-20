// Says why a call failed, in a bar above what the user was doing (see failures.ts).
import { MessageBar, MessageBarBody } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { failureMessageId } from './failures';

/** Nothing when there is no error. */
export function FailureBar({ error }: { readonly error: unknown }) {
  const { l10n } = useLocalization();
  if (error === null || error === undefined) {
    return null;
  }
  return (
    <MessageBar intent="error">
      <MessageBarBody>{l10n.getString(failureMessageId(error))}</MessageBarBody>
    </MessageBar>
  );
}
