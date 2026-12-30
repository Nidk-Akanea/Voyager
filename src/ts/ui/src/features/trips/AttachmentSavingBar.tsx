// Says what became of an attached file the user saves on their computer: under way, saved, or why it is not.
import { MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { AttachmentSaving } from '@voyager/grpc-client';

const MESSAGES: Readonly<Record<Exclude<AttachmentSaving, 'saved' | 'cancelled'>, string>> = {
  busy: 'wishes-attachment-not-saved-busy',
  gone: 'wishes-refused-attachment-not-found',
  unreachable: 'trips-server-unreachable',
  'not-written': 'wishes-attachment-not-saved-not-written',
  failed: 'trips-failed',
};

export interface AttachmentSavingBarProps {
  /** The name of the file, as it was when the user asked for it. */
  readonly name: string;
  /** Undefined while the file is read and the user chooses where to put it. */
  readonly saving: AttachmentSaving | undefined;
}

export function AttachmentSavingBar({ name, saving }: AttachmentSavingBarProps) {
  const { l10n } = useLocalization();
  switch (saving) {
    case undefined:
      return <Spinner size="tiny" label={l10n.getString('wishes-attachment-saving', { name })} />;
    case 'cancelled':
      return null;
    case 'saved':
      return (
        <MessageBar intent="success" layout="multiline">
          <MessageBarBody>{l10n.getString('wishes-attachment-saved', { name })}</MessageBarBody>
        </MessageBar>
      );
    default:
      return (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>
            {l10n.getString('wishes-attachment-not-saved', { name })} {l10n.getString(MESSAGES[saving])}
          </MessageBarBody>
        </MessageBar>
      );
  }
}
