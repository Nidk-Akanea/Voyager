// The files on their way to become images: where each one is, or why it failed, and what the user can do (spec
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
import type { ImageUpload } from './useImageUploads';

const STATE_MESSAGES = {
  waiting: 'wishes-image-waiting',
  preparing: 'wishes-image-preparing',
  sending: 'wishes-image-sending',
} as const;

const useStyles = makeStyles({
  progress: { justifyContent: 'flex-start' },
});

export interface ImageUploadListProps {
  readonly uploads: readonly ImageUpload[];
  readonly onRetry: (id: string) => void;
  readonly onAbandon: (id: string) => void;
  /** The file that had the focus left the list: something else must get it. */
  readonly onFocusLost: () => void;
}

export function ImageUploadList({ uploads, onRetry, onAbandon, onFocusLost }: ImageUploadListProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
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
    <ul
      ref={list}
      className={mergeClasses(shared.list, shared.spacedList)}
      aria-label={l10n.getString('wishes-images-uploads')}
      aria-live="polite"
    >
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
            <Spinner className={styles.progress} size="tiny" label={l10n.getString(STATE_MESSAGES[state])} />
          )}
          <div className={shared.row}>
            {canRetry === true && (
              <Button
                size="small"
                onClick={() => {
                  onRetry(id);
                }}
              >
                {l10n.getString('wishes-image-retry')}
              </Button>
            )}
            <Button
              size="small"
              onClick={() => {
                onAbandon(id);
              }}
            >
              {l10n.getString(state === 'failed' ? 'wishes-image-dismiss' : 'wishes-image-abandon')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
