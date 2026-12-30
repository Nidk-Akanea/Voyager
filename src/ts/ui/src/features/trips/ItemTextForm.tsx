// Changes, in the item itself, the short text of something added to a wish: the caption of an image, the name of an
// attached file (spec docs/specs/projet-images-et-pieces-jointes.md).
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState } from 'react';

import { useTripsStyles } from './styles';

export interface ItemTextFormProps {
  /** What the form does, for a screen reader. */
  readonly title: string;
  readonly label: string;
  readonly hint: string;
  readonly required?: boolean;
  /** The text as it was when the member started; empty for none. */
  readonly text: string;
  readonly pending: boolean;
  /** Whether something is typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onSave: (text: string) => void;
  readonly onCancel: () => void;
}

export function ItemTextForm({
  title,
  label,
  hint,
  required = false,
  text,
  pending,
  onUnsentChange,
  onSave,
  onCancel,
}: ItemTextFormProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const [initial] = useState(text);
  const [typed, setTyped] = useState(initial);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
  }, []);

  // noValidate: the server checks the text and says why it refuses it, in the user's language.
  return (
    <form
      noValidate
      className={styles.form}
      aria-label={title}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(typed);
      }}
    >
      <Field required={required} label={label} hint={hint}>
        <Input
          ref={field}
          value={typed}
          readOnly={pending}
          onChange={(_, { value }) => {
            setTyped(value);
            onUnsentChange(value !== initial);
          }}
        />
      </Field>
      <div className={styles.row}>
        <Button appearance="primary" size="small" type="submit" disabledFocusable={pending}>
          {l10n.getString('trips-save')}
        </Button>
        <Button size="small" disabledFocusable={pending} onClick={onCancel}>
          {l10n.getString('trips-cancel')}
        </Button>
      </div>
    </form>
  );
}
