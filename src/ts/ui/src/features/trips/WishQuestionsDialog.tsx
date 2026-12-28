// The questions of a wish: the members ask, answer, then close with what the group keeps (spec
// docs/specs/projet-parcours-de-l-ebauche.md, "Les questions"). Once the wish is no longer worked on, they are only
// read.
import { mergeClasses } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { AskQuestionForm } from './AskQuestionForm';
import { useTripsStyles } from './styles';
import { useReturnToItem } from './useReturnToItem';
import { WishItemsDialog } from './WishItemsDialog';
import { WishQuestionItem } from './WishQuestionItem';
import { isDeletion, useChangeQuestion, type QuestionChange, type QuestionDraft } from './wishQuestionsApi';
import { canHaveQuestions } from './wishStanding';

export interface WishQuestionsDialogProps {
  /** The wish as it is now: the dialog follows what the other members do. */
  readonly wish: Wish;
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishQuestionsDialog({ wish, readError, onReadAgain, onClose }: WishQuestionsDialogProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  // One change at a time, whatever the question: its failure shows where it was asked for.
  const change = useChangeQuestion(wish.tripId);
  // One text at a time besides the new question, so that nothing typed is lost by starting another.
  const [draft, setDraft] = useState<QuestionDraft>();
  // What is typed and not sent. Not a state: only leaving needs it.
  const unsent = useRef({ question: false, draft: false });
  const { list, closeButton, returnTo } = useReturnToItem(wish.questions);

  const canChange = canHaveQuestions(wish);
  // A question deleted by its author while the user writes about it stays until they are done: their text is not lost.
  const questions =
    draft === undefined || wish.questions.some((question) => question.questionId === draft.question.questionId)
      ? wish.questions
      : [...wish.questions, draft.question];

  const send = (value: QuestionChange, onSuccess?: () => void, onError?: (error: unknown) => void) => {
    if (change.isPending) {
      return;
    }
    change.mutate(value, { onSuccess, onError });
  };
  const errorOf = (questionId: string) =>
    change.variables?.kind !== 'ask' && change.variables?.questionId === questionId ? change.error : null;
  const stopDraft = (questionId: string) => {
    unsent.current.draft = false;
    setDraft(undefined);
    returnTo({ itemId: questionId });
  };
  const cancelDraft = (questionId: string) => {
    change.reset();
    stopDraft(questionId);
  };

  return (
    <WishItemsDialog
      title={l10n.getString('wishes-questions-title', { text: wish.text })}
      intro={l10n.getString(canChange ? 'wishes-questions-intro' : 'wishes-questions-read-only')}
      readError={readError}
      onReadAgain={onReadAgain}
      pending={change.isPending}
      hasUnsent={() => unsent.current.question || unsent.current.draft}
      onCancelRemoval={
        draft !== undefined && isDeletion(draft)
          ? () => {
              cancelDraft(draft.question.questionId);
            }
          : undefined
      }
      closeButton={closeButton}
      onStay={(element) => {
        returnTo({ element });
      }}
      onClose={onClose}
    >
      <AskQuestionForm
        canAsk={canChange}
        pending={change.isPending}
        error={change.variables?.kind === 'ask' ? change.error : null}
        onUnsentChange={(isUnsent) => {
          unsent.current.question = isUnsent;
        }}
        onAsk={(questionId, text, onSuccess, onError) => {
          send({ kind: 'ask', wishId: wish.wishId, questionId, text }, onSuccess, onError);
        }}
      />
      {questions.length > 0 && (
        <ul
          ref={list}
          className={mergeClasses(styles.list, styles.spacedList)}
          aria-label={l10n.getString('wishes-questions')}
        >
          {questions.map((question) => (
            <WishQuestionItem
              key={question.questionId}
              question={question}
              canChange={canChange}
              writing={draft !== undefined}
              draft={draft?.question.questionId === question.questionId ? draft : undefined}
              pending={change.isPending}
              error={errorOf(question.questionId)}
              onDraft={(started) => {
                // The failure of something else has nothing to say about what the user starts.
                change.reset();
                setDraft(started);
              }}
              onCancelDraft={() => {
                cancelDraft(question.questionId);
              }}
              onUnsentChange={(isUnsent) => {
                unsent.current.draft = isUnsent;
              }}
              onSendDraft={(value, onError) => {
                send(
                  { ...value, wishId: wish.wishId },
                  () => {
                    stopDraft(question.questionId);
                  },
                  onError,
                );
              }}
              onReopen={() => {
                send({ kind: 'reopen', wishId: wish.wishId, questionId: question.questionId }, () => {
                  returnTo({ itemId: question.questionId });
                });
              }}
            />
          ))}
        </ul>
      )}
    </WishItemsDialog>
  );
}
