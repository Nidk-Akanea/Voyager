// What a member writes about a question: an answer, a correction, or what the group keeps of it to close it (spec of the
// draft, "Les questions", rules 2, 3 and 6).
import { Button, Field, Input, makeStyles, Textarea, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';

import { useTripsStyles } from './styles';
import { useCreationId } from './useCreationId';
import type { QuestionDraftChange, TextDraft } from './wishQuestionsApi';

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
});

/** What the form says for each text. */
const MESSAGES: Readonly<Record<TextDraft['kind'], { label: string; hint: string; send: string }>> = {
  answer: { label: 'wishes-answer-new', hint: 'wishes-answer-hint', send: 'wishes-answer-send' },
  correct: { label: 'wishes-question-corrected', hint: 'wishes-question-hint', send: 'trips-save' },
  'correct-answer': { label: 'wishes-answer-corrected', hint: 'wishes-answer-hint', send: 'trips-save' },
  close: {
    label: 'wishes-question-conclusion',
    hint: 'wishes-question-conclusion-hint',
    send: 'wishes-question-close',
  },
};

/** The text the form starts from; for a question opened again, what the group kept of it before. */
function initialText(draft: TextDraft): string {
  switch (draft.kind) {
    case 'answer':
      return '';
    case 'correct':
      return draft.question.text;
    case 'correct-answer':
      return draft.answer.text;
    case 'close':
      return draft.question.conclusion;
  }
}

export interface WishQuestionFormProps {
  readonly draft: TextDraft;
  readonly pending: boolean;
  /** Whether something is typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onSend: (change: QuestionDraftChange, onError?: (error: unknown) => void) => void;
  readonly onCancel: () => void;
}

export function WishQuestionForm({ draft, pending, onUnsentChange, onSend, onCancel }: WishQuestionFormProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [text, setText] = useState(() => initialText(draft));
  const newAnswer = useCreationId();
  // Whichever of the two fields is shown.
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.focus();
  }, []);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const { questionId } = draft.question;
    switch (draft.kind) {
      case 'answer':
        onSend({ kind: 'answer', questionId, answerId: newAnswer.id, text }, newAnswer.renewIfTaken);
        break;
      case 'correct':
        onSend({ kind: 'correct', questionId, text });
        break;
      case 'correct-answer':
        onSend({ kind: 'correct-answer', questionId, answerId: draft.answer.answerId, text });
        break;
      case 'close':
        onSend({ kind: 'close', questionId, conclusion: text });
        break;
    }
  };

  const messages = MESSAGES[draft.kind];
  const input = {
    ref: field,
    value: text,
    readOnly: pending,
    onChange: (_: unknown, data: { readonly value: string }) => {
      setText(data.value);
      onUnsentChange(data.value.trim() !== '' && data.value !== initialText(draft));
    },
  };
  // noValidate: the server checks the text and says why it refuses it, in the user's language.
  return (
    <form noValidate className={styles.form} onSubmit={submit}>
      <Field label={l10n.getString(messages.label)} hint={l10n.getString(messages.hint)} required>
        {/* Only an answer may have several lines. */}
        {draft.kind === 'answer' || draft.kind === 'correct-answer' ? (
          <Textarea resize="vertical" {...input} />
        ) : (
          <Input {...input} />
        )}
      </Field>
      <div className={shared.row}>
        <Button appearance="primary" size="small" type="submit" disabledFocusable={pending}>
          {l10n.getString(messages.send)}
        </Button>
        <Button size="small" disabledFocusable={pending} onClick={onCancel}>
          {l10n.getString('trips-cancel')}
        </Button>
      </div>
    </form>
  );
}
