// Notes a wish in a few words, above the board (spec docs/specs/projet-page-du-voyage.md, "Noter une envie"). Enter is
// enough: the wish is then to classify. The "+" offers the types; the one chosen goes before the field, which then asks the
// right question. In a trip without a wish, the form is all there is, with the types as shortcuts.
import { Button, Display, Input, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';

import { WishKind } from '@voyager/grpc-client';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { AddIcon } from '../../components/icons';
import { ChooseWishKind } from './ChooseWishKind';
import { ChosenKindButton } from './ChosenKindButton';
import { FailureBar } from './FailureBar';
import { BOARD_TOOL_HEIGHT, useTripsStyles } from './styles';
import { useCreationId } from './useCreationId';
import { useAddWish } from './wishesApi';
import { CHOSEN_KINDS, WISH_KIND_LOOKS } from './wishKindLooks';
import { WishKindIcon } from './WishKindIcon';

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    flexGrow: 1,
  },
  firstForm: {
    gap: tokens.spacingVerticalXXL,
    width: '100%',
    maxWidth: '840px',
    marginInline: 'auto',
    paddingBlock: '10vh',
  },
  title: {
    textAlign: 'center',
  },
  field: {
    width: '100%',
    maxWidth: 'none',
    height: BOARD_TOOL_HEIGHT,
    paddingInline: tokens.spacingHorizontalSNudge,
    fontSize: tokens.fontSizeBase400,
  },
  firstField: {
    height: '64px',
    paddingInline: tokens.spacingHorizontalS,
    fontSize: tokens.fontSizeBase500,
  },
  text: {
    paddingInline: tokens.spacingHorizontalM,
  },
  kinds: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: tokens.spacingHorizontalS,
    maxWidth: '720px',
    listStyleType: 'none',
    margin: '0 auto',
    padding: 0,
  },
  shortcut: {
    gap: tokens.spacingHorizontalS,
    paddingInlineStart: tokens.spacingHorizontalSNudge,
    fontWeight: tokens.fontWeightRegular,
  },
});

export interface AddWishFormProps {
  readonly tripId: string;
  /** The trip has no wish yet. */
  readonly isFirst: boolean;
  readonly onAdded: () => void;
}

export function AddWishForm({ tripId, isFirst, onAdded }: AddWishFormProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const add = useAddWish(tripId);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<WishKind>(WishKind.UNSPECIFIED);
  const wishId = useCreationId();
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const look = kind === WishKind.UNSPECIFIED ? undefined : WISH_KIND_LOOKS[kind];

  // A type was chosen: the member goes on with the text, once the list has closed and given the keyboard back.
  const [choices, setChoices] = useState(0);
  useEffect(() => {
    if (choices > 0) {
      field.current?.focus();
    }
  }, [choices]);
  const choose = (chosen: WishKind) => {
    setKind(chosen);
    setChoices((count) => count + 1);
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    // The Enter key sends the form too, even while the button waits.
    if (add.isPending) {
      return;
    }
    add.mutate(
      { id: wishId.id, value: { text, kind } },
      {
        onSuccess: () => {
          // The button that sent the form goes away with the type: the keyboard stays for the next wish.
          if (form.current?.contains(document.activeElement)) {
            field.current?.focus();
          }
          setText('');
          setKind(WishKind.UNSPECIFIED);
          wishId.renew();
          onAdded();
        },
        onError: wishId.renewIfTaken,
      },
    );
  };

  const placeholder = look?.questionMessageId ?? (isFirst ? 'wishes-new-examples' : 'wishes-new-question');
  return (
    <form ref={form} className={mergeClasses(styles.form, isFirst && styles.firstForm)} onSubmit={submit}>
      {isFirst && (
        <Display as="h2" className={mergeClasses(styles.title, onBackdrop)}>
          {l10n.getString('wishes-new-question')}
        </Display>
      )}
      <Input
        ref={field}
        appearance="filled-lighter"
        className={mergeClasses(shared.roundField, styles.field, isFirst && styles.firstField)}
        input={{ className: styles.text }}
        aria-label={l10n.getString('wishes-new-text')}
        placeholder={l10n.getString(placeholder)}
        value={text}
        // Read-only rather than disabled: the focus stays for the next wish.
        readOnly={add.isPending}
        onChange={(_, data) => {
          setText(data.value);
        }}
        contentBefore={
          kind === WishKind.UNSPECIFIED ? undefined : (
            <ChooseWishKind chosen={kind} onChoose={choose}>
              <ChosenKindButton kind={kind} disabledFocusable={add.isPending} />
            </ChooseWishKind>
          )
        }
        contentAfter={
          isFirst || look !== undefined ? (
            <Button appearance="primary" shape="circular" size="large" type="submit" disabledFocusable={add.isPending}>
              {l10n.getString('wishes-add')}
            </Button>
          ) : (
            <ChooseWishKind chosen={kind} onChoose={choose}>
              <Tooltip content={l10n.getString('wishes-new-choose-kind')} relationship="label">
                <Button
                  appearance="primary"
                  shape="circular"
                  size="large"
                  icon={<AddIcon />}
                  disabledFocusable={add.isPending}
                />
              </Tooltip>
            </ChooseWishKind>
          )
        }
      />
      {isFirst && (
        <ul className={styles.kinds} aria-label={l10n.getString('wishes-kind')}>
          {CHOSEN_KINDS.map((offered) => (
            <li key={offered}>
              <Button
                className={styles.shortcut}
                shape="circular"
                size="large"
                icon={<WishKindIcon kind={offered} />}
                aria-pressed={offered === kind}
                disabledFocusable={add.isPending}
                onClick={() => {
                  choose(offered);
                }}
              >
                {l10n.getString(WISH_KIND_LOOKS[offered].oneOfItMessageId)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <FailureBar error={add.error} />
    </form>
  );
}
