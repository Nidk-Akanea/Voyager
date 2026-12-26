// The answers to a question, in the order they were written, and what the user may do with theirs.
import { Body1, Button, Caption1, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishAnswer } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { useWrittenBy } from './useWrittenBy';

const useStyles = makeStyles({
  answers: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    borderLeft: `${tokens.strokeWidthThick} solid ${tokens.colorNeutralStroke2}`,
  },
  text: {
    display: 'block',
    whiteSpace: 'pre-line',
  },
});

export interface WishAnswersProps {
  readonly answers: readonly WishAnswer[];
  /** The question is open, and the user is writing nothing else. */
  readonly canChange: boolean;
  readonly pending: boolean;
  readonly onCorrect: (answer: WishAnswer) => void;
  readonly onDelete: (answer: WishAnswer) => void;
}

export function WishAnswers({ answers, canChange, pending, onCorrect, onDelete }: WishAnswersProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();

  return (
    <ul className={mergeClasses(shared.list, styles.answers)} aria-label={l10n.getString('wishes-answers')}>
      {answers.map((answer) => (
        <li key={answer.answerId}>
          <Body1 className={styles.text}>{answer.text}</Body1>
          <Caption1>
            {writtenBy({
              isMe: answer.writtenByMe,
              name: answer.authorName,
              writtenAt: answer.writtenAt,
              isEdited: answer.isEdited,
            })}
          </Caption1>
          {canChange && answer.writtenByMe && (
            <div className={shared.row}>
              <Button
                size="small"
                disabledFocusable={pending}
                onClick={() => {
                  onCorrect(answer);
                }}
              >
                {l10n.getString('wishes-answer-correct')}
              </Button>
              <Button
                size="small"
                disabledFocusable={pending}
                onClick={() => {
                  onDelete(answer);
                }}
              >
                {l10n.getString('wishes-answer-delete')}
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
