// The PDF files attached to a wish: any member adds, renames, removes and saves them on their computer, whatever the
// type and the status of the wish (spec docs/specs/projet-images-et-pieces-jointes.md, "Les pièces jointes").
import { mergeClasses } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { TripFileVolume, Wish } from '@voyager/grpc-client';

import { AttachmentSavingBar } from './AttachmentSavingBar';
import { ChooseFiles } from './ChooseFiles';
import { FilesNearlyFullWarning } from './FilesNearlyFullWarning';
import { FileUploadList } from './FileUploadList';
import { useTripsStyles } from './styles';
import { useAttachmentUploads } from './useAttachmentUploads';
import { useReturnToItem } from './useReturnToItem';
import { WishAttachmentItem } from './WishAttachmentItem';
import {
  useChangeAttachment,
  useSaveAttachment,
  type AttachmentChange,
  type AttachmentDraft,
} from './wishAttachmentsApi';
import { WishItemsDialog } from './WishItemsDialog';

const SHOWN_TYPES = 'application/pdf,.pdf';

export interface WishAttachmentsDialogProps {
  /** The wish as it is now: the dialog follows what the other members do. */
  readonly wish: Wish;
  /** What the files of the trip weigh; undefined until the board says so. */
  readonly fileVolume: TripFileVolume | undefined;
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishAttachmentsDialog({
  wish,
  fileVolume,
  readError,
  onReadAgain,
  onClose,
}: WishAttachmentsDialogProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const { uploads, add, retry, abandon } = useAttachmentUploads(wish);
  const save = useSaveAttachment(wish);
  // One change at a time, whatever the file: its failure shows where it was asked for.
  const change = useChangeAttachment(wish.tripId);
  const [draft, setDraft] = useState<AttachmentDraft>();
  // Whether a new name is typed and not sent. Not a state: only leaving needs it.
  const unsent = useRef(false);
  const { list, closeButton, returnTo } = useReturnToItem(wish.attachments);

  // A file removed by another member while the user renames it stays until they are done: what they typed is not lost.
  const attachments =
    draft === undefined || wish.attachments.some(({ attachmentId }) => attachmentId === draft.attachment.attachmentId)
      ? wish.attachments
      : [...wish.attachments, draft.attachment];

  const stopDraft = (attachmentId: string) => {
    unsent.current = false;
    setDraft(undefined);
    returnTo({ itemId: attachmentId });
  };
  const cancelDraft = (attachmentId: string) => {
    change.reset();
    stopDraft(attachmentId);
  };
  const send = (value: AttachmentChange) => {
    if (!change.isPending) {
      change.mutate(value, {
        onSuccess: () => {
          stopDraft(value.attachmentId);
        },
      });
    }
  };

  return (
    <WishItemsDialog
      title={l10n.getString('wishes-attachments-title', { text: wish.text })}
      intro={l10n.getString('wishes-attachments-intro')}
      readError={readError}
      onReadAgain={onReadAgain}
      pending={change.isPending}
      hasUnsent={() => unsent.current}
      hasFilesOnTheirWay={uploads.some(({ state }) => state !== 'failed')}
      onStepBack={
        draft?.kind === 'remove'
          ? () => {
              cancelDraft(draft.attachment.attachmentId);
            }
          : undefined
      }
      closeButton={closeButton}
      onStay={(element) => {
        returnTo({ element });
      }}
      onClose={onClose}
    >
      <FilesNearlyFullWarning fileVolume={fileVolume} />
      {/* Always there, so that a screen reader says what it comes to hold. */}
      <div aria-live="polite">
        {save.variables !== undefined && (
          <AttachmentSavingBar
            name={save.variables.name}
            saving={save.isError ? 'failed' : save.isPending ? undefined : save.data}
          />
        )}
      </div>
      {attachments.length > 0 && (
        <ul
          ref={list}
          className={mergeClasses(styles.list, styles.spacedList)}
          aria-label={l10n.getString('wishes-attachments')}
        >
          {attachments.map((attachment) => {
            const { attachmentId } = attachment;
            const reference = { wishId: wish.wishId, attachmentId };
            return (
              <WishAttachmentItem
                key={attachmentId}
                attachment={attachment}
                busy={draft !== undefined}
                draft={draft?.attachment.attachmentId === attachmentId ? draft : undefined}
                pending={change.isPending}
                saving={save.isPending}
                error={change.variables?.attachmentId === attachmentId ? change.error : null}
                onSave={() => {
                  save.mutate(attachment);
                }}
                onDraft={(kind) => {
                  // The failure of something else has nothing to say about what the user starts.
                  change.reset();
                  setDraft({ kind, attachment });
                }}
                onCancelDraft={() => {
                  cancelDraft(attachmentId);
                }}
                onUnsentChange={(isUnsent) => {
                  unsent.current = isUnsent;
                }}
                onRename={(name) => {
                  send({ ...reference, kind: 'rename', name });
                }}
                onRemove={() => {
                  send({ ...reference, kind: 'remove' });
                }}
              />
            );
          })}
        </ul>
      )}
      <FileUploadList
        label={l10n.getString('wishes-attachments-uploads')}
        preparingLabel={l10n.getString('wishes-attachment-reading')}
        uploads={uploads}
        onRetry={retry}
        onAbandon={abandon}
        onFocusLost={() => {
          returnTo({});
        }}
      />
      <ChooseFiles
        label={l10n.getString('wishes-attachments-add')}
        hint={l10n.getString('wishes-attachments-add-hint')}
        shownTypes={SHOWN_TYPES}
        onAdd={add}
      />
    </WishItemsDialog>
  );
}
