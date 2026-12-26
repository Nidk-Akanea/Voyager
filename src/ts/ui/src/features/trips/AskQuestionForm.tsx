// Asks a new question on a wish (spec of the draft, "Les questions", rule 1).
import { Button, Field, Input, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import { FailureBar } from './FailureBar';
import { useCreationId } from './useCreationId';

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: tokens.spacingVerticalS,
  },
  field: {
    alignSelf: 'stretch',
  },
});

export interface AskQuestionFormProps {
  /** False once the wish is no longer worked on: the form then only stays for what is already typed. */
  readonly canAsk: boolean;
  readonly pending: boolean;
  /** The failure of the last question sent. */
  readonly error: unknown;
  /** Whether something is typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onAsk: (questionId: string, text: string, onSuccess: () => void, onError: (error: unknown) => void) => void;
}

export function AskQuestionForm({ canAsk, pending, error, onUnsentChange, onAsk }: AskQuestionFormProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [text, setText] = useState('');
  const { id, renew, renewIfTaken } = useCreationId();

  if (!canAsk && text === '') {
    return null;
  }
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onAsk(
      id,
      text,
      () => {
        setText('');
        onUnsentChange(false);
        renew();
      },
      renewIfTaken,
    );
  };

  return (
    <form noValidate className={styles.form} onSubmit={submit}>
      <Field
        className={styles.field}
        label={l10n.getString('wishes-question-new')}
        hint={l10n.getString('wishes-question-hint')}
      >
        <Input
          value={text}
          // Read-only rather than disabled: the focus stays for the next question.
          readOnly={pending}
          onChange={(_, data) => {
            setText(data.value);
            onUnsentChange(data.value.trim() !== '');
          }}
        />
      </Field>
      <FailureBar error={error} />
      <Button appearance="primary" type="submit" disabledFocusable={pending}>
        {l10n.getString('wishes-question-ask')}
      </Button>
    </form>
  );
}
