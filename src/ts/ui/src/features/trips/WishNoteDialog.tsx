// The note of a wish: any member reads it, writes it and changes it, whatever the type and the status of the wish (spec
// docs/specs/projet-details-d-une-envie.md, "La note mise en forme"). When another member changed it meanwhile, both are
// shown, and the user chooses.
import { Button, Field, makeStyles, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { FormattedText, Wish } from '@voyager/grpc-client';

import { isSameText, textOf } from '../../components/formattedText/blocks';
import { FormattedTextField } from '../../components/formattedText/FormattedTextField';
import { FormattedTextView } from '../../components/formattedText/FormattedTextView';
import { FailureBar } from './FailureBar';
import { isNoteChanged } from './failures';
import { useTripsStyles } from './styles';
import { useChangeNote } from './wishesApi';
import { WishItemsDialog } from './WishItemsDialog';

const useStyles = makeStyles({
  choice: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
  theirs: {
    maxHeight: '25vh',
    overflowY: 'auto',
    padding: tokens.spacingHorizontalM,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
  },
});

/** The note being written, and what it was when the user started. */
interface Writing {
  readonly start: FormattedText | undefined;
  readonly startVersion: number;
  readonly text: FormattedText;
}

export interface WishNoteDialogProps {
  /** The wish as it is now. */
  readonly wish: Wish;
  /** Why the board could not be read again; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishNoteDialog({ wish, readError, onReadAgain, onClose }: WishNoteDialogProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const change = useChangeNote(wish.tripId);
  // Without a note, there is nothing to read: the user writes at once.
  const [writing, setWriting] = useState(wish.formattedNote === undefined ? startOf(wish) : undefined);
  const closeButton = useRef<HTMLButtonElement>(null);

  // Not while the user's own note is sent: the board then shows it, and it is nobody else's.
  const changedMeanwhile =
    writing !== undefined &&
    !change.isPending &&
    !change.isSuccess &&
    wish.noteVersion !== writing.startVersion &&
    !isSameText(wish.formattedNote, writing.text);

  const save = (readVersion: number) => {
    if (writing !== undefined && !change.isPending) {
      change.mutate({ wishId: wish.wishId, note: writing.text, readVersion }, { onSuccess: onClose });
    }
  };

  return (
    <WishItemsDialog
      title={l10n.getString('wishes-note-title', { text: wish.text })}
      intro={l10n.getString('wishes-note-intro')}
      readError={readError}
      onReadAgain={onReadAgain}
      pending={change.isPending}
      hasUnsent={() => writing !== undefined && !isSameText(writing.text, writing.start)}
      onCancelRemoval={undefined}
      closeButton={closeButton}
      onStay={(hadFocus) => {
        (hadFocus instanceof HTMLElement ? hadFocus : closeButton.current)?.focus();
      }}
      onClose={onClose}
    >
      {writing === undefined ? (
        <>
          {/* Removed by another member since the dialog opened: there is nothing left to read. */}
          <FormattedTextView text={wish.formattedNote ?? textOf([])} />
          <div className={shared.row}>
            <Button
              onClick={() => {
                setWriting(startOf(wish));
              }}
            >
              {l10n.getString('trips-change')}
            </Button>
          </div>
        </>
      ) : (
        <>
          {changedMeanwhile && (
            <div className={styles.choice} role="group" aria-label={l10n.getString('wishes-note-theirs')}>
              <MessageBar intent="warning" layout="multiline">
                <MessageBarBody>
                  {l10n.getString(
                    wish.formattedNote === undefined
                      ? 'wishes-note-removed-meanwhile'
                      : 'wishes-note-changed-meanwhile',
                  )}
                </MessageBarBody>
              </MessageBar>
              {wish.formattedNote !== undefined && (
                <div className={styles.theirs} tabIndex={0}>
                  <FormattedTextView text={wish.formattedNote} />
                </div>
              )}
              <div className={shared.row}>
                <Button
                  onClick={() => {
                    save(wish.noteVersion);
                  }}
                >
                  {l10n.getString('wishes-note-save-mine')}
                </Button>
                <Button onClick={onClose}>{l10n.getString('wishes-note-keep-theirs')}</Button>
              </div>
            </div>
          )}
          <Field label={l10n.getString('wishes-note')} hint={l10n.getString('wishes-note-hint')}>
            <FormattedTextField
              label={l10n.getString('wishes-note')}
              start={writing.start}
              readOnly={change.isPending}
              onChange={(text) => {
                setWriting({ ...writing, text });
              }}
            />
          </Field>
          {/* What the other member wrote says it better. */}
          {!(changedMeanwhile && isNoteChanged(change.error)) && <FailureBar error={change.error} />}
          <div className={shared.row}>
            <Button
              appearance="primary"
              // The user first reads what the other member wrote, and chooses above.
              disabledFocusable={change.isPending || changedMeanwhile}
              onClick={() => {
                save(writing.startVersion);
              }}
            >
              {l10n.getString('trips-save')}
            </Button>
          </div>
        </>
      )}
    </WishItemsDialog>
  );
}

function startOf({ formattedNote, noteVersion }: Wish): Writing {
  return { start: formattedNote, startVersion: noteVersion, text: formattedNote ?? textOf([]) };
}
