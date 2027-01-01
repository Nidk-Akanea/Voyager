// A part of a wish on its page: its fields, then what another member changed of it meanwhile, for the user to choose, or why
// it was refused (spec docs/specs/projet-design-et-ambiance.md, "La page d'une envie", rules 5 and 6).
import { Body1, Button, makeStyles, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, type ReactNode } from 'react';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';

const useStyles = makeStyles({
  part: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    outlineStyle: 'none',
  },
  theirs: {
    maxHeight: '25vh',
    overflowY: 'auto',
    padding: tokens.spacingHorizontalM,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    overflowWrap: 'anywhere',
  },
});

export interface EditedPartProps {
  /** Whether another member changed it since the user read it. */
  readonly isInConflict: boolean;
  /** What the other member gave; undefined when they removed it. */
  readonly theirs: ReactNode;
  /** Whether the user removes it, rather than changes it. */
  readonly isRemoval?: boolean;
  /** Why the server refused it at the last saving. */
  readonly failure: unknown;
  readonly onKeepMine: () => void;
  readonly onTakeTheirs: () => void;
  readonly children: ReactNode;
}

export function EditedPart({
  isInConflict,
  theirs,
  isRemoval = false,
  failure,
  onKeepMine,
  onTakeTheirs,
  children,
}: EditedPartProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const part = useRef<HTMLDivElement>(null);
  const choose = (chosen: () => void) => () => {
    chosen();
    // The button goes with the question: the keyboard stays here.
    part.current?.focus();
  };
  return (
    <div ref={part} className={styles.part} tabIndex={-1}>
      {children}
      {isInConflict ? (
        <div role="group" aria-label={l10n.getString('wishes-conflict')} className={shared.form}>
          <MessageBar intent="warning" layout="multiline">
            <MessageBarBody>
              {l10n.getString(theirs === undefined ? 'wishes-conflict-removed' : 'wishes-conflict-changed')}
            </MessageBarBody>
          </MessageBar>
          {theirs !== undefined && (
            <div className={styles.theirs} tabIndex={0}>
              {typeof theirs === 'string' ? <Body1>{theirs}</Body1> : theirs}
            </div>
          )}
          <div className={shared.row}>
            <Button size="small" onClick={choose(onKeepMine)}>
              {l10n.getString(isRemoval ? 'wishes-conflict-remove-anyway' : 'wishes-conflict-keep-mine')}
            </Button>
            <Button size="small" onClick={choose(onTakeTheirs)}>
              {l10n.getString(theirs === undefined ? 'wishes-conflict-accept-removal' : 'wishes-conflict-take-theirs')}
            </Button>
          </div>
        </div>
      ) : (
        <FailureBar error={failure} />
      )}
    </div>
  );
}
