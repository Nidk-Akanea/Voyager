// The address and the name of a link, as typed: the same fields to add one and to correct one.
import { Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { Ref } from 'react';

import type { LinkValues } from './wishEdits';

export interface WishLinkFieldsProps {
  readonly values: LinkValues;
  readonly addressField?: Ref<HTMLInputElement>;
  readonly onChange: (values: LinkValues) => void;
}

export function WishLinkFields({ values, addressField, onChange }: WishLinkFieldsProps) {
  const { l10n } = useLocalization();
  return (
    <>
      <Field label={l10n.getString('wishes-link-address')} hint={l10n.getString('wishes-link-address-hint')} required>
        <Input
          ref={addressField}
          type="url"
          value={values.address}
          onChange={(_, { value }) => {
            onChange({ ...values, address: value });
          }}
        />
      </Field>
      <Field label={l10n.getString('wishes-link-name')} hint={l10n.getString('wishes-link-name-hint')}>
        <Input
          value={values.name}
          onChange={(_, { value }) => {
            onChange({ ...values, name: value });
          }}
        />
      </Field>
    </>
  );
}
