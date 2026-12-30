// A PDF attached to a wish: its name, what it weighs, who added it and when, and what a member may do with it (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les pièces jointes"). The app never opens it.
import { Body1Strong, Button, Caption1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishAttachment } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { ItemRemovalConfirmation } from './ItemRemovalConfirmation';
import { ItemTextForm } from './ItemTextForm';
import { useTripsStyles } from './styles';
import { useFileSize } from './useFileSize';
import { useWrittenBy } from './useWrittenBy';
import type { AttachmentDraft } from './wishAttachmentsApi';

export interface WishAttachmentItemProps {
  readonly attachment: WishAttachment;
  /** The user is already renaming or removing a file, this one or another. */
  readonly busy: boolean;
  /** What the user is doing with this file. */
  readonly draft: AttachmentDraft | undefined;
  readonly pending: boolean;
  /** A file is being saved on the computer, this one or another. */
  readonly saving: boolean;
  /** The failure of the last change of this file. */
  readonly error: unknown;
  readonly onSave: () => void;
  readonly onDraft: (kind: AttachmentDraft['kind']) => void;
  readonly onCancelDraft: () => void;
  /** Whether the new name was typed and not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onRename: (name: string) => void;
  readonly onRemove: () => void;
}

export function WishAttachmentItem({
  attachment,
  busy,
  draft,
  pending,
  saving,
  error,
  onSave,
  onDraft,
  onCancelDraft,
  onUnsentChange,
  onRename,
  onRemove,
}: WishAttachmentItemProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const fileSize = useFileSize();
  const { attachmentId, name, byteCount, addedByMe, authorName, addedAt } = attachment;

  return (
    <li className={styles.framedItem} aria-label={name} data-item-id={attachmentId} tabIndex={-1}>
      <Body1Strong>{name}</Body1Strong>
      <Caption1>{l10n.getString('wishes-attachment-size', { size: fileSize(byteCount) })}</Caption1>
      <Caption1>{writtenBy({ isMe: addedByMe, name: authorName, writtenAt: addedAt, isEdited: false })}</Caption1>
      <FailureBar error={error} />
      {draft?.kind === 'rename' && (
        <ItemTextForm
          title={l10n.getString('wishes-attachment-rename')}
          label={l10n.getString('wishes-attachment-name')}
          hint={l10n.getString('wishes-attachment-name-hint')}
          required
          text={draft.attachment.name}
          pending={pending}
          onUnsentChange={onUnsentChange}
          onSave={onRename}
          onCancel={onCancelDraft}
        />
      )}
      {draft?.kind === 'remove' && (
        <ItemRemovalConfirmation
          warning={l10n.getString('wishes-attachment-remove-warning')}
          confirmLabel={l10n.getString('wishes-attachment-remove-confirm')}
          pending={pending}
          onConfirm={onRemove}
          onCancel={onCancelDraft}
        />
      )}
      {!busy && (
        <div className={styles.row}>
          <Button size="small" disabledFocusable={pending || saving} onClick={onSave}>
            {l10n.getString('wishes-attachment-save')}
          </Button>
          <Button
            size="small"
            disabledFocusable={pending}
            onClick={() => {
              onDraft('rename');
            }}
          >
            {l10n.getString('wishes-attachment-rename')}
          </Button>
          <Button
            size="small"
            disabledFocusable={pending}
            onClick={() => {
              onDraft('remove');
            }}
          >
            {l10n.getString('wishes-attachment-remove')}
          </Button>
        </div>
      )}
    </li>
  );
}
