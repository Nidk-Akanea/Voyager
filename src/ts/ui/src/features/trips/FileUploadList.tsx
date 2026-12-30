// The files on their way to a wish: where each one is, or why it failed, and what the user can do (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Pour les deux", rule 7).
import {
  Body1,
  Button,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarBody,
  Spinner,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef } from 'react';

import { useTripsStyles } from './styles';
import type { FileUpload } from './useFileUploads';

const useStyles = makeStyles({
  progress: { justifyContent: 'flex-start' },
});

export interface FileUploadListProps {
  readonly label: string;
  /** What is done with a file before it is sent. */
  readonly preparingLabel: string;
  readonly uploads: readonly FileUpload[];
  readonly onRetry: (id: string) => void;
  readonly onAbandon: (id: string) => void;
  /** The file that had the focus left the list: something else must get it. */
  readonly onFocusLost: () => void;
}

export function FileUploadList({
  label,
  preparingLabel,
  uploads,
  onRetry,
  onAbandon,
  onFocusLost,
}: FileUploadListProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const stateLabels = {
    waiting: l10n.getString('wishes-upload-waiting'),
    preparing: preparingLabel,
    sending: l10n.getString('wishes-upload-sending'),
  };
  const list = useRef<HTMLUListElement>(null);
  // The file whose button has the focus: the button goes when it is used, or when the file is sent.
  const focused = useRef<string>(undefined);
  useEffect(() => {
    if (focused.current === undefined || document.activeElement !== document.body) {
      return;
    }
    const item = [...(list.current?.children ?? [])].find(
      (child) => child instanceof HTMLElement && child.dataset.uploadId === focused.current,
    );
    if (item instanceof HTMLElement) {
      item.focus();
    } else {
      focused.current = undefined;
      onFocusLost();
    }
  }, [uploads, onFocusLost]);
  return (
    <ul ref={list} className={mergeClasses(shared.list, shared.spacedList)} aria-label={label} aria-live="polite">
      {uploads.map(({ id, name, state, failureId, canRetry }) => (
        <li
          key={id}
          className={shared.framedItem}
          aria-label={name}
          data-upload-id={id}
          tabIndex={-1}
          onFocus={() => {
            focused.current = id;
          }}
        >
          <Body1>{name}</Body1>
          {state === 'failed' ? (
            failureId !== undefined && (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{l10n.getString(failureId)}</MessageBarBody>
              </MessageBar>
            )
          ) : (
            <Spinner className={styles.progress} size="tiny" label={stateLabels[state]} />
          )}
          <div className={shared.row}>
            {canRetry === true && (
              <Button
                size="small"
                onClick={() => {
                  onRetry(id);
                }}
              >
                {l10n.getString('wishes-upload-retry')}
              </Button>
            )}
            <Button
              size="small"
              onClick={() => {
                onAbandon(id);
              }}
            >
              {l10n.getString(state === 'failed' ? 'wishes-upload-dismiss' : 'wishes-upload-abandon')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
