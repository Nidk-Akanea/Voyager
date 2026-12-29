// Writes the caption of an image, which a screen reader also says (spec docs/specs/projet-images-et-pieces-jointes.md, "Les
// images", rule 6).
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState } from 'react';

import { useTripsStyles } from './styles';

export interface CaptionImageFormProps {
  /** The caption as it was when the member started; empty for none. */
  readonly caption: string;
  readonly pending: boolean;
  /** Whether something is typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onSave: (caption: string) => void;
  readonly onCancel: () => void;
}

export function CaptionImageForm({ caption, pending, onUnsentChange, onSave, onCancel }: CaptionImageFormProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const [initial] = useState(caption);
  const [typed, setTyped] = useState(initial);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
  }, []);

  // noValidate: the server checks the length and says why it refuses it, in the user's language.
  return (
    <form
      noValidate
      className={styles.form}
      aria-label={l10n.getString('wishes-image-caption-change')}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(typed);
      }}
    >
      <Field label={l10n.getString('wishes-image-caption')} hint={l10n.getString('wishes-image-caption-hint')}>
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
