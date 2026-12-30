// The dialog of what the members add to a wish, such as its questions, its links, its images and its attached files. It
// closes only when the user asks for it, and never loses in silence what they typed.
import {
  Body1,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState, type ReactNode, type Ref } from 'react';

import { LoadFailure } from './LoadFailure';
import { UnsentWarning, type UnsentKind } from './UnsentWarning';

const useStyles = makeStyles({
  wide: {
    maxWidth: 'min(1200px, 95vw)',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
});

export interface WishItemsDialogProps {
  readonly title: string;
  readonly intro: string;
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  /** A change is being sent: the dialog stays open, since its failure would be hidden. */
  readonly pending: boolean;
  /** Whether something is typed that was not sent; asked when the user leaves. */
  readonly hasUnsent: () => boolean;
  /** Whether files the user chose are being added: leaving gives them up. */
  readonly hasFilesOnTheirWay?: boolean;
  /** Takes most of the window, to show an image large. */
  readonly wide?: boolean;
  /**
   * What the Escape key does before it closes the dialog, such as giving up the removal the user is asked about; undefined
   * for nothing.
   */
  readonly onStepBack: (() => void) | undefined;
  readonly closeButton: Ref<HTMLButtonElement>;
  /** The user stays after all: what had the focus must get it back. */
  readonly onStay: (hadFocus: Element | null) => void;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

function unsentKind(hasText: boolean, hasFiles: boolean): UnsentKind | undefined {
  if (hasText) {
    return hasFiles ? 'text-and-files' : 'text';
  }
  return hasFiles ? 'files' : undefined;
}

export function WishItemsDialog({
  title,
  intro,
  readError,
  onReadAgain,
  pending,
  hasUnsent,
  hasFilesOnTheirWay = false,
  wide = false,
  onStepBack,
  closeButton,
  onStay,
  onClose,
  children,
}: WishItemsDialogProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  // The user asked to leave with something that was not sent; and what had the focus then.
  const [leaving, setLeaving] = useState<UnsentKind>();
  const hadFocus = useRef<Element>(null);

  const stay = () => {
    setLeaving(undefined);
    onStay(hadFocus.current);
  };
  const leave = () => {
    if (pending) {
      return;
    }
    const unsent = unsentKind(hasUnsent(), hasFilesOnTheirWay);
    if (unsent === undefined) {
      onClose();
    } else {
      hadFocus.current = document.activeElement;
      setLeaving(unsent);
    }
  };
  // The Escape key first gives up what is asked, whether to leave, then what the dialog says.
  const onEscape = () => {
    if (leaving !== undefined) {
      stay();
    } else if (onStepBack !== undefined && !pending) {
      onStepBack();
    } else {
      leave();
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(_, data) => {
        // Only the Escape key and "Close" close the dialog, not a click beside it.
        if (data.type !== 'backdropClick') {
          onEscape();
        }
      }}
    >
      <DialogSurface className={wide ? styles.wide : undefined}>
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent className={styles.content}>
            <Body1>{intro}</Body1>
            {readError !== null && <LoadFailure error={readError} onRetry={onReadAgain} />}
            {children}
          </DialogContent>
          <DialogActions>
            {leaving !== undefined ? (
              <UnsentWarning kind={leaving} onContinue={stay} onLeave={onClose} />
            ) : (
              <Button ref={closeButton} disabledFocusable={pending} onClick={leave}>
                {l10n.getString('wishes-items-leave')}
              </Button>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
