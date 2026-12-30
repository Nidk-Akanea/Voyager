// The form of a traveler: name, nickname, birth date, description and avatar (spec, the traveler, rule 3). It only
// captures: the server checks and cleans what is sent, and says why it refuses it. One state per field rather than React
// Hook Form (ADR-0006): the form is small and has no rule of its own (backlog, Q63).
import {
  Button,
  Checkbox,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Textarea,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState, type SyntheticEvent } from 'react';

import { AvatarFormat, type Traveler } from '@voyager/grpc-client';

import { MAXIMUM_AVATAR_BYTES, type AvatarChange, type TravelerDraft } from './api';
import { fromInputValue, toInputValue } from './calendarDate';
import { FailureBar } from './FailureBar';
import { useTripPanelWork } from './tripPanelWork';

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  actions: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
  },
});

// The images the server accepts; it recognizes them by their content, this only helps the file picker.
const IMAGE_TYPES = 'image/png,image/jpeg,image/webp';

export interface TravelerEditorProps {
  /** The traveler to change; a new one without it. */
  readonly traveler?: Traveler;
  /** The name to start with for a new traveler, such as the name of the account for the profile. */
  readonly suggestedName?: string;
  readonly submitLabel: string;
  /** Says, before saving, that the members of the group will see what is entered (spec, the traveler, rule 6). */
  readonly showGroupNotice: boolean;
  readonly pending: boolean;
  /** The failure of the last attempt. */
  readonly error: unknown;
  readonly onSubmit: (draft: TravelerDraft) => void;
  readonly onCancel?: () => void;
}

/** The fields of a traveler and the button that sends them; a new traveler, or one to change. */
export function TravelerEditor({
  traveler,
  suggestedName = '',
  submitLabel,
  showGroupNotice,
  pending,
  error,
  onSubmit,
  onCancel,
}: TravelerEditorProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  // What the fields show before the user changes anything.
  const untouched = {
    name: traveler?.name ?? suggestedName,
    nickname: traveler?.nickname ?? '',
    birthDate: toInputValue(traveler?.birthDate),
    description: traveler?.description ?? '',
  };
  const [name, setName] = useState(untouched.name);
  const [nickname, setNickname] = useState(untouched.nickname);
  const [birthDate, setBirthDate] = useState(untouched.birthDate);
  // Unreadable: a date the field cannot give (partly typed, or a year of more than four digits). Sent as it is, it would
  // go as "no date" and erase the one the traveler had: the form says so instead of sending it.
  const [birthDateUnreadable, setBirthDateUnreadable] = useState(false);
  const [description, setDescription] = useState(untouched.description);
  // The image chosen, kept apart from "remove": unticking "remove" sends the chosen image again.
  const [chosenAvatar, setChosenAvatar] = useState<Uint8Array>();
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarTooLarge, setAvatarTooLarge] = useState(false);
  const hasAvatar = traveler !== undefined && traveler.avatarFormat !== AvatarFormat.UNSPECIFIED;

  useTripPanelWork({
    unsent:
      name !== untouched.name ||
      nickname !== untouched.nickname ||
      birthDate !== untouched.birthDate ||
      birthDateUnreadable ||
      description !== untouched.description ||
      chosenAvatar !== undefined ||
      avatarTooLarge ||
      removeAvatar,
    pending,
  });

  // The last file chosen: a slow read of an earlier one must not take its place.
  const lastFile = useRef<File>(undefined);

  const chooseAvatar = async (file: File | undefined) => {
    lastFile.current = file;
    setChosenAvatar(undefined);
    // A too large image is refused here, without sending it; the server checks the rest (its format).
    const tooLarge = file !== undefined && file.size > MAXIMUM_AVATAR_BYTES;
    setAvatarTooLarge(tooLarge);
    if (file !== undefined && !tooLarge) {
      const content = new Uint8Array(await file.arrayBuffer());
      if (lastFile.current === file) {
        setChosenAvatar(content);
      }
    }
  };

  const avatar: AvatarChange = removeAvatar
    ? { kind: 'remove' }
    : chosenAvatar === undefined
      ? { kind: 'keep' }
      : { kind: 'replace', content: chosenAvatar };
  const blocked = pending || birthDateUnreadable || (avatarTooLarge && !removeAvatar);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!blocked) {
      onSubmit({ name, nickname, birthDate, description, avatar });
    }
  };

  return (
    // noValidate: the server checks the fields and says why it refuses one, in the user's language.
    <form className={styles.form} noValidate onSubmit={submit}>
      <Field label={l10n.getString('trips-traveler-name')} required>
        <Input
          value={name}
          onChange={(_, data) => {
            setName(data.value);
          }}
        />
      </Field>
      <Field label={l10n.getString('trips-traveler-nickname')} hint={l10n.getString('trips-traveler-nickname-hint')}>
        <Input
          value={nickname}
          onChange={(_, data) => {
            setNickname(data.value);
          }}
        />
      </Field>
      <Field
        label={l10n.getString('trips-traveler-birth-date')}
        validationMessage={birthDateUnreadable ? l10n.getString('trips-refused-birth-date-malformed') : undefined}
      >
        <Input
          type="date"
          value={birthDate}
          onChange={(event, data) => {
            setBirthDate(data.value);
            setBirthDateUnreadable(
              event.target.validity.badInput || (data.value !== '' && fromInputValue(data.value) === undefined),
            );
          }}
        />
      </Field>
      <Field label={l10n.getString('trips-traveler-description')}>
        <Textarea
          value={description}
          onChange={(_, data) => {
            setDescription(data.value);
          }}
        />
      </Field>
      <Field
        label={l10n.getString('trips-traveler-avatar')}
        hint={l10n.getString('trips-traveler-avatar-hint')}
        validationMessage={avatarTooLarge ? l10n.getString('trips-refused-avatar-too-large') : undefined}
      >
        {(fieldProps) => (
          <input
            {...fieldProps}
            type="file"
            accept={IMAGE_TYPES}
            disabled={removeAvatar}
            onChange={(event) => {
              void chooseAvatar(event.target.files?.[0]);
            }}
          />
        )}
      </Field>
      {hasAvatar && (
        <Checkbox
          label={l10n.getString('trips-traveler-remove-avatar')}
          checked={removeAvatar}
          onChange={(_, data) => {
            setRemoveAvatar(data.checked === true);
          }}
        />
      )}
      {showGroupNotice && (
        <MessageBar intent="info">
          <MessageBarBody>{l10n.getString('trips-group-notice')}</MessageBarBody>
        </MessageBar>
      )}
      <FailureBar error={error} />
      <div className={styles.actions}>
        <Button appearance="primary" type="submit" disabled={blocked}>
          {submitLabel}
        </Button>
        {onCancel !== undefined && (
          <Button disabled={pending} onClick={onCancel}>
            {l10n.getString('trips-cancel')}
          </Button>
        )}
      </div>
    </form>
  );
}
