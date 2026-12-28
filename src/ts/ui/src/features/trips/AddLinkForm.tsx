// Adds a link to a wish (spec of the details of a wish, "Les liens", rules 1 and 2).
import { Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useCreationId } from './useCreationId';
import { WishLinkFields } from './WishLinkFields';
import type { LinkValues } from './wishLinksApi';

const EMPTY: LinkValues = { address: '', name: '' };

export interface AddLinkFormProps {
  readonly pending: boolean;
  /** The failure of the last link sent. */
  readonly error: unknown;
  /** Whether something is typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onAdd: (
    linkId: string,
    values: LinkValues,
    onSuccess: () => void,
    onError: (error: unknown) => void,
  ) => void;
}

export function AddLinkForm({ pending, error, onUnsentChange, onAdd }: AddLinkFormProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const [values, setValues] = useState(EMPTY);
  const { id, renew, renewIfTaken } = useCreationId();

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onAdd(
      id,
      values,
      () => {
        setValues(EMPTY);
        onUnsentChange(false);
        renew();
      },
      renewIfTaken,
    );
  };

  // noValidate: the server checks the address and says why it refuses it, in the user's language.
  return (
    <form noValidate className={styles.form} aria-label={l10n.getString('wishes-link-new')} onSubmit={submit}>
      <WishLinkFields
        values={values}
        pending={pending}
        onChange={(typed) => {
          setValues(typed);
          onUnsentChange(typed.address.trim() !== '' || typed.name.trim() !== '');
        }}
      />
      <FailureBar error={error} />
      <div>
        <Button appearance="primary" type="submit" disabledFocusable={pending}>
          {l10n.getString('wishes-link-add')}
        </Button>
      </div>
    </form>
  );
}
