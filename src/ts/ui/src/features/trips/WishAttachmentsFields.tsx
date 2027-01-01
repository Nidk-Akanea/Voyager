// The PDF files attached to a wish, on its page: any member adds, renames, removes and saves them on their computer (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les pièces jointes").
import { Button, Caption1, Field, Input, mergeClasses } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishAttachment } from '@voyager/grpc-client';

import { AttachmentSavingBar } from './AttachmentSavingBar';
import { ChooseFiles } from './ChooseFiles';
import { LostItemEdits } from './LostItemEdits';
import { RemoveItemButton } from './RemoveItemButton';
import { StagedFileList } from './StagedFileList';
import { useTripsStyles } from './styles';
import { useFileSize } from './useFileSize';
import type { WishPageWork } from './useWishPage';
import { useWrittenBy } from './useWrittenBy';
import { useSaveAttachment } from './wishAttachmentsApi';
import { isToBeRemoved } from './wishEdits';
import { WishItemPart } from './WishPart';

const SHOWN_TYPES = 'application/pdf,.pdf';

export function WishAttachmentsFields({ work }: { readonly work: WishPageWork }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const { wish, files } = work;
  // To the computer of the user: nothing the group sees.
  const save = useSaveAttachment(wish);

  return (
    <>
      <Caption1>{l10n.getString('wishes-attachments-intro')}</Caption1>
      {/* Always there, so that a screen reader says what it comes to hold. */}
      <div aria-live="polite">
        {save.variables !== undefined && (
          <AttachmentSavingBar
            name={save.variables.name}
            saving={save.isError ? 'failed' : save.isPending ? undefined : save.data}
          />
        )}
      </div>
      <LostItemEdits work={work} kind="attachments" />
      {wish.attachments.length > 0 && (
        <ul className={mergeClasses(styles.list, styles.spacedList)} aria-label={l10n.getString('wishes-attachments')}>
          {wish.attachments.map((attachment) => (
            <WishAttachmentItem
              key={attachment.attachmentId}
              work={work}
              attachment={attachment}
              isSavingFile={save.isPending}
              onSaveFile={() => {
                save.mutate(attachment);
              }}
            />
          ))}
        </ul>
      )}
      <StagedFileList work={work} kind="attachment" label={l10n.getString('wishes-attachments-uploads')} />
      <ChooseFiles
        label={l10n.getString('wishes-attachments-add')}
        hint={l10n.getString('wishes-attachments-add-hint')}
        shownTypes={SHOWN_TYPES}
        onAdd={(chosen) => {
          files.add('attachment', chosen);
        }}
      />
    </>
  );
}

interface WishAttachmentItemProps {
  readonly work: WishPageWork;
  readonly attachment: WishAttachment;
  /** A file is being saved on the computer, this one or another. */
  readonly isSavingFile: boolean;
  readonly onSaveFile: () => void;
}

function WishAttachmentItem({ work, attachment, isSavingFile, onSaveFile }: WishAttachmentItemProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const fileSize = useFileSize();
  const { attachmentId, name, byteCount, addedByMe, authorName, addedAt } = attachment;
  const isRemoved = isToBeRemoved(work.edits, 'attachments', attachmentId);

  return (
    <li className={styles.framedItem} aria-label={name}>
      <WishItemPart work={work} kind="attachments" id={attachmentId} now={name}>
        <Field label={l10n.getString('wishes-attachment-name')} required>
          <Input
            value={work.edits.items.attachments.get(attachmentId)?.wanted ?? name}
            readOnly={isRemoved}
            onChange={(_, { value }) => {
              work.editItem('attachments', attachmentId, value);
            }}
          />
        </Field>
      </WishItemPart>
      <Caption1>{l10n.getString('wishes-attachment-size', { size: fileSize(byteCount) })}</Caption1>
      <Caption1>{writtenBy({ isMe: addedByMe, name: authorName, writtenAt: addedAt, isEdited: false })}</Caption1>
      <div className={styles.row}>
        <Button size="small" disabledFocusable={isSavingFile} onClick={onSaveFile}>
          {l10n.getString('wishes-attachment-save')}
        </Button>
        <RemoveItemButton
          work={work}
          kind="attachments"
          id={attachmentId}
          removeLabel={l10n.getString('wishes-attachment-remove')}
        />
      </div>
    </li>
  );
}
