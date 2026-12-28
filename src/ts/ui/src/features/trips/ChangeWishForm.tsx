// Changes a wish: its text, its note and its type (spec of the wishes, the wish, rule 2). Says, before saving, which
// wishes a new type detaches (spec, "Trier et regrouper", rule 5), and that it removes the position, or the period and the
// duration (spec of the details of a wish, "Changer de type").
import {
  Button,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Select,
  Textarea,
  Title3,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type RefObject, type SyntheticEvent } from 'react';

import { WishKind, type Wish } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { useTripsStyles } from './styles';
import { useUpdateWish } from './wishesApi';
import { canHavePosition, canHaveTiming, isAttachable, kindMessageId, WISH_KINDS } from './wishKinds';
import { WishTexts } from './WishTexts';

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
  },
});

export interface ChangeWishFormProps {
  /** The wish as it was when the form opened. */
  readonly wish: Wish;
  /** The destination it is attached to now; empty for none. */
  readonly destinationId: string;
  /** Whether it has a position now. */
  readonly hasPosition: boolean;
  /** Whether it has a period or a duration now. */
  readonly hasTiming: boolean;
  /** The wishes attached to it now. */
  readonly attached: readonly Wish[];
  /** The first field, for the board to bring the user back to the open form. */
  readonly textField: RefObject<HTMLInputElement | null>;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}

export function ChangeWishForm({
  wish,
  destinationId,
  hasPosition,
  hasTiming,
  attached,
  textField,
  onSaved,
  onCancel,
}: ChangeWishFormProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const update = useUpdateWish(wish.tripId);
  const [text, setText] = useState(wish.text);
  const [note, setNote] = useState(wish.note);
  const [kind, setKind] = useState(wish.kind);
  const title = l10n.getString('wishes-change-title', { text: wish.text });

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!update.isPending) {
      update.mutate({ wishId: wish.wishId, draft: { text, note, kind } }, { onSuccess: onSaved });
    }
  };

  return (
    // noValidate: the server checks the fields and says why it refuses one, in the user's language.
    <form className={styles.form} noValidate aria-label={title} onSubmit={submit}>
      <Title3 as="h3">{title}</Title3>
      <Field label={l10n.getString('wishes-text')} required>
        <Input
          // The form opens above the board, maybe far from the wish: the focus brings the user there.
          autoFocus
          ref={textField}
          value={text}
          onChange={(_, data) => {
            setText(data.value);
          }}
        />
      </Field>
      <Field label={l10n.getString('wishes-kind')}>
        <Select
          value={String(kind)}
          onChange={(_, data) => {
            setKind(WISH_KINDS.find((candidate) => String(candidate) === data.value) ?? WishKind.UNSPECIFIED);
          }}
        >
          {WISH_KINDS.map((candidate) => (
            <option key={candidate} value={String(candidate)}>
              {l10n.getString(kindMessageId(candidate))}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={l10n.getString('wishes-note')} hint={l10n.getString('wishes-note-hint')}>
        <Textarea
          resize="vertical"
          value={note}
          onChange={(_, data) => {
            setNote(data.value);
          }}
        />
      </Field>
      {kind !== WishKind.DESTINATION && attached.length > 0 && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>
            {l10n.getString('wishes-change-detaches-attached')}
            <WishTexts wishes={attached} />
          </MessageBarBody>
        </MessageBar>
      )}
      {destinationId !== '' && !isAttachable(kind) && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{l10n.getString('wishes-change-detaches-itself')}</MessageBarBody>
        </MessageBar>
      )}
      {hasPosition && !canHavePosition(kind) && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{l10n.getString('wishes-change-removes-position')}</MessageBarBody>
        </MessageBar>
      )}
      {hasTiming && !canHaveTiming(kind) && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{l10n.getString('wishes-change-removes-timing')}</MessageBarBody>
        </MessageBar>
      )}
      <FailureBar error={update.error} />
      <div className={shared.row}>
        <Button appearance="primary" type="submit" disabledFocusable={update.isPending}>
          {l10n.getString('trips-save')}
        </Button>
        <Button disabled={update.isPending} onClick={onCancel}>
          {l10n.getString('trips-cancel')}
        </Button>
      </div>
    </form>
  );
}
