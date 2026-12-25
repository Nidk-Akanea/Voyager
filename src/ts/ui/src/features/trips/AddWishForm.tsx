// Notes a wish in a few words; its type and its note come later (spec of the wishes, the wish, rule 2).
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import { WishKind } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useCreationId } from './useCreationId';
import { useAddWish } from './wishesApi';

export function AddWishForm({ tripId, onAdded }: { readonly tripId: string; readonly onAdded: () => void }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const add = useAddWish(tripId);
  const [text, setText] = useState('');
  const wishId = useCreationId();

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    // The Enter key sends the form too, even while the button waits.
    if (add.isPending) {
      return;
    }
    add.mutate(
      { id: wishId.id, value: { text, note: '', kind: WishKind.UNSPECIFIED } },
      {
        onSuccess: () => {
          setText('');
          wishId.renew();
          onAdded();
        },
        onError: wishId.renewIfTaken,
      },
    );
  };

  return (
    <form onSubmit={submit}>
      <div className={styles.row}>
        <Field label={l10n.getString('wishes-new-text')}>
          <Input
            value={text}
            // Read-only rather than disabled: the focus stays for the next wish.
            readOnly={add.isPending}
            onChange={(_, data) => {
              setText(data.value);
            }}
          />
        </Field>
        <Button appearance="primary" type="submit" disabledFocusable={add.isPending}>
          {l10n.getString('wishes-add')}
        </Button>
      </div>
      <FailureBar error={add.error} />
    </form>
  );
}
