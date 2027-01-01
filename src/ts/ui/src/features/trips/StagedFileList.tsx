// The files the user adds on the page of a wish: each goes when the page is saved, or says why it cannot (spec
// docs/specs/projet-design-et-ambiance.md, "La page d'une envie", rules 2 and 6).
import {
  Body1,
  Button,
  Caption1,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarBody,
  Spinner,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef } from 'react';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import type { StagedFileKind } from './useStagedFiles';
import type { WishPageWork } from './useWishPage';

const useStyles = makeStyles({
  list: { outlineStyle: 'none' },
  progress: { justifyContent: 'flex-start' },
  preview: {
    maxWidth: '160px',
    maxHeight: '120px',
    objectFit: 'contain',
    alignSelf: 'flex-start',
    borderRadius: tokens.borderRadiusMedium,
  },
});

export interface StagedFileListProps {
  readonly work: WishPageWork;
  readonly kind: StagedFileKind;
  readonly label: string;
}

export function StagedFileList({ work, kind, label }: StagedFileListProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const list = useRef<HTMLUListElement>(null);
  const files = work.files.files.filter((file) => file.kind === kind);
  return (
    <ul
      ref={list}
      className={mergeClasses(shared.list, shared.spacedList, styles.list)}
      aria-label={label}
      aria-live="polite"
      tabIndex={-1}
    >
      {files.map(({ id, name, state, refusalId, preview }) => (
        <li key={id} className={shared.framedItem} aria-label={name}>
          {preview !== undefined && <img className={styles.preview} src={preview} alt="" />}
          <Body1>{name}</Body1>
          {state === 'preparing' && (
            <Spinner className={styles.progress} size="tiny" label={l10n.getString('wishes-file-preparing')} />
          )}
          {state === 'ready' && <Caption1>{l10n.getString('wishes-file-to-add')}</Caption1>}
          {refusalId !== undefined && (
            <MessageBar intent="error" layout="multiline">
              <MessageBarBody>{l10n.getString(refusalId)}</MessageBarBody>
            </MessageBar>
          )}
          <FailureBar error={work.outcome?.failures.get(`files:${id}`)} />
          <div>
            <Button
              size="small"
              onClick={() => {
                work.files.remove(new Set([id]));
                // The button goes with the file: the keyboard stays here.
                list.current?.focus();
              }}
            >
              {l10n.getString('wishes-file-give-up')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
