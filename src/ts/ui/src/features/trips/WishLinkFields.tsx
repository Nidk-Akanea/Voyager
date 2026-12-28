// The address and the name of a link, as typed: the same fields to add one and to correct one.
import { Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { Ref } from 'react';

import type { LinkValues } from './wishLinksApi';

export interface WishLinkFieldsProps {
  readonly values: LinkValues;
  readonly pending: boolean;
  readonly addressField?: Ref<HTMLInputElement>;
  readonly onChange: (values: LinkValues) => void;
}

export function WishLinkFields({ values, pending, addressField, onChange }: WishLinkFieldsProps) {
  const { l10n } = useLocalization();
  // Read-only rather than disabled while it is sent: the focus stays.
  return (
    <>
      <Field label={l10n.getString('wishes-link-address')} hint={l10n.getString('wishes-link-address-hint')} required>
        <Input
          ref={addressField}
          type="url"
          value={values.address}
          readOnly={pending}
          onChange={(_, { value }) => {
            onChange({ ...values, address: value });
          }}
        />
      </Field>
      <Field label={l10n.getString('wishes-link-name')} hint={l10n.getString('wishes-link-name-hint')}>
        <Input
          value={values.name}
          readOnly={pending}
          onChange={(_, { value }) => {
            onChange({ ...values, name: value });
          }}
        />
      </Field>
    </>
  );
}
