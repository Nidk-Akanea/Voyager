// A question of a wish: who asked it, its answers, what the group keeps of it once closed, and what the user may do with
// it (spec of the draft, "Les questions").
import { Badge, Body1, Body1Strong, Button, Caption1, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishQuestion } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useWrittenBy } from './useWrittenBy';
import { WishAnswers } from './WishAnswers';
import { WishQuestionDeletion } from './WishQuestionDeletion';
import { WishQuestionForm } from './WishQuestionForm';
import { isDeletion, type QuestionDraft, type QuestionDraftChange } from './wishQuestionsApi';

const useStyles = makeStyles({
  question: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingHorizontalM,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    // A long link breaks instead of widening the dialog.
    overflowWrap: 'anywhere',
  },
  toggle: {
    cursor: 'pointer',
  },
});

export interface WishQuestionItemProps {
  readonly question: WishQuestion;
  /** The group works on the wish. */
  readonly canChange: boolean;
  /** The user is already writing, about this question or another. Opening a question again loses nothing of it. */
  readonly writing: boolean;
  /** What the user is writing about this question. */
  readonly draft: QuestionDraft | undefined;
  readonly pending: boolean;
  /** The failure of the last change of this question. */
  readonly error: unknown;
  readonly onDraft: (draft: QuestionDraft) => void;
  readonly onCancelDraft: () => void;
  /** Whether the draft holds something typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onSendDraft: (change: QuestionDraftChange, onError?: (error: unknown) => void) => void;
  readonly onReopen: () => void;
}

export function WishQuestionItem({
  question,
  canChange,
  writing,
  draft,
  pending,
  error,
  onDraft,
  onCancelDraft,
  onUnsentChange,
  onSendDraft,
  onReopen,
}: WishQuestionItemProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const canWrite = canChange && !writing && question.isOpen;
  const answers = (
    <WishAnswers
      answers={question.answers}
      canChange={canWrite}
      pending={pending}
      onCorrect={(answer) => {
        onDraft({ kind: 'correct-answer', question, answer });
      }}
      onDelete={(answer) => {
        onDraft({ kind: 'delete-answer', question, answer });
      }}
    />
  );

  return (
    <li className={styles.question} aria-label={question.text} data-question-id={question.questionId} tabIndex={-1}>
      <div>
        <Body1Strong>{question.text}</Body1Strong>{' '}
        {!question.isOpen && <Badge appearance="tint">{l10n.getString('wishes-question-closed')}</Badge>}
      </div>
      <Caption1>
        {writtenBy({
          isMe: question.askedByMe,
          name: question.authorName,
          writtenAt: question.askedAt,
          isEdited: question.isEdited,
        })}
      </Caption1>
      {!question.isOpen && (
        <Body1>{l10n.getString('wishes-question-conclusion-kept', { conclusion: question.conclusion })}</Body1>
      )}
      {question.answers.length > 0 &&
        (question.isOpen ? (
          answers
        ) : (
          // The group already keeps what matters: the answers of a closed question are folded.
          <details>
            <summary className={styles.toggle}>
              <Caption1>{l10n.getString('wishes-answers-count', { count: question.answers.length })}</Caption1>
            </summary>
            {answers}
          </details>
        ))}
      <FailureBar error={error} />
      {draft !== undefined &&
        (isDeletion(draft) ? (
          <WishQuestionDeletion draft={draft} pending={pending} onDelete={onSendDraft} onCancel={onCancelDraft} />
        ) : (
          <WishQuestionForm
            draft={draft}
            pending={pending}
            onUnsentChange={onUnsentChange}
            onSend={onSendDraft}
            onCancel={onCancelDraft}
          />
        ))}
      {canWrite && (
        <div className={shared.row}>
          <Button
            size="small"
            disabledFocusable={pending}
            onClick={() => {
              onDraft({ kind: 'answer', question });
            }}
          >
            {l10n.getString('wishes-question-answer')}
          </Button>
          <Button
            size="small"
            disabledFocusable={pending}
            onClick={() => {
              onDraft({ kind: 'close', question });
            }}
          >
            {l10n.getString('wishes-question-close')}
          </Button>
          {question.askedByMe && (
            <Button
              size="small"
              disabledFocusable={pending}
              onClick={() => {
                onDraft({ kind: 'correct', question });
              }}
            >
              {l10n.getString('wishes-question-correct')}
            </Button>
          )}
          {question.askedByMe && question.answers.length === 0 && (
            <Button
              size="small"
              disabledFocusable={pending}
              onClick={() => {
                onDraft({ kind: 'delete', question });
              }}
            >
              {l10n.getString('wishes-question-delete')}
            </Button>
          )}
        </div>
      )}
      {canChange && !question.isOpen && (
        <div>
          <Button size="small" disabledFocusable={pending} onClick={onReopen}>
            {l10n.getString('wishes-question-reopen')}
          </Button>
        </div>
      )}
    </li>
  );
}
