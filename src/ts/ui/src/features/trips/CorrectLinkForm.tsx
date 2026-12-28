// Corrects the address and the name of a link (spec of the details of a wish, "Les liens", rule 5).
import { Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState } from 'react';

import type { WishLink } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { WishLinkFields } from './WishLinkFields';
import type { LinkValues } from './wishLinksApi';

export interface CorrectLinkFormProps {
  /** The link as it was when the member started. */
  readonly link: WishLink;
  readonly pending: boolean;
  /** Whether something is typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onCorrect: (values: LinkValues) => void;
  readonly onCancel: () => void;
}

export function CorrectLinkForm({ link, pending, onUnsentChange, onCorrect, onCancel }: CorrectLinkFormProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const [values, setValues] = useState<LinkValues>({ address: link.address, name: link.name });
  const addressField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    addressField.current?.focus();
  }, []);

  return (
    <form
      noValidate
      className={styles.form}
      aria-label={l10n.getString('wishes-link-correct')}
      onSubmit={(event) => {
        event.preventDefault();
        onCorrect(values);
      }}
    >
      <WishLinkFields
        values={values}
        pending={pending}
        addressField={addressField}
        onChange={(typed) => {
          setValues(typed);
          onUnsentChange(typed.address !== link.address || typed.name !== link.name);
        }}
      />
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
