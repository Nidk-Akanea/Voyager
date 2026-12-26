// The questions of a wish: the members ask, answer, then close with what the group keeps (spec
// docs/specs/projet-parcours-de-l-ebauche.md, "Les questions"). Once the wish is no longer worked on, they are only
// read.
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
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { AskQuestionForm } from './AskQuestionForm';
import { LoadFailure } from './LoadFailure';
import { useTripsStyles } from './styles';
import { UnsentWarning } from './UnsentWarning';
import { useReturnToQuestion } from './useReturnToQuestion';
import { WishQuestionItem } from './WishQuestionItem';
import { isDeletion, useChangeQuestion, type QuestionChange, type QuestionDraft } from './wishQuestionsApi';
import { canHaveQuestions } from './wishStanding';

const useStyles = makeStyles({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  questions: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
});

export interface WishQuestionsDialogProps {
  /** The wish as it is now: the dialog follows what the other members do. */
  readonly wish: Wish;
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishQuestionsDialog({ wish, readError, onReadAgain, onClose }: WishQuestionsDialogProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  // One change at a time, whatever the question: its failure shows where it was asked for.
  const change = useChangeQuestion(wish.tripId);
  // One text at a time besides the new question, so that nothing typed is lost by starting another.
  const [draft, setDraft] = useState<QuestionDraft>();
  // What is typed and not sent. Not a state: only leaving needs it.
  const unsent = useRef({ question: false, draft: false });
  // The user asked to leave with something typed that was not sent; and what had the focus then.
  const [leaving, setLeaving] = useState(false);
  const hadFocus = useRef<Element>(null);
  const { list, closeButton, returnTo } = useReturnToQuestion(wish.questions);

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
    returnTo({ questionId });
  };
  const cancelDraft = (questionId: string) => {
    change.reset();
    stopDraft(questionId);
  };
  const continueWriting = () => {
    setLeaving(false);
    returnTo({ element: hadFocus.current });
  };
  const leave = () => {
    // A failure would be hidden.
    if (change.isPending) {
      return;
    }
    if (unsent.current.question || unsent.current.draft) {
      hadFocus.current = document.activeElement;
      setLeaving(true);
    } else {
      onClose();
    }
  };
  // The Escape key first gives up what is asked: whether to leave, then whether to delete.
  const onEscape = () => {
    if (leaving) {
      continueWriting();
    } else if (draft !== undefined && isDeletion(draft) && !change.isPending) {
      cancelDraft(draft.question.questionId);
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
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{l10n.getString('wishes-questions-title', { text: wish.text })}</DialogTitle>
          <DialogContent className={styles.content}>
            <Body1>{l10n.getString(canChange ? 'wishes-questions-intro' : 'wishes-questions-read-only')}</Body1>
            {readError !== null && <LoadFailure error={readError} onRetry={onReadAgain} />}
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
                className={mergeClasses(shared.list, styles.questions)}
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
                        returnTo({ questionId: question.questionId });
                      });
                    }}
                  />
                ))}
              </ul>
            )}
          </DialogContent>
          <DialogActions>
            {leaving ? (
              <UnsentWarning onContinue={continueWriting} onLeave={onClose} />
            ) : (
              <Button ref={closeButton} disabledFocusable={change.isPending} onClick={leave}>
                {l10n.getString('wishes-questions-leave')}
              </Button>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
