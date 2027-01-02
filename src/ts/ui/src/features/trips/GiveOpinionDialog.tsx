// The opinion of the user on a wish: gives it, changes it or withdraws it (spec of the board, "L'avis"). The question
// asked for the comment depends on the opinion.
import {
  Button,
  Caption1,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  makeStyles,
  Radio,
  RadioGroup,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import { WishOpinionLevel, type Wish } from '@voyager/grpc-client';

import { FailureBar } from './FailureBar';
import { isTooManyMustHaves } from './failures';
import { useChangeMyOpinion, type OpinionDraft } from './wishesApi';
import { levelMessageId, myOpinion, OPINION_LEVELS, questionMessageId } from './wishStanding';
import { WishTexts } from './WishTexts';

const useStyles = makeStyles({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
});

export interface GiveOpinionDialogProps {
  /** The wish as it was when the dialog opened. */
  readonly wish: Wish;
  /** The opinion the user just asked for; by default, the one they gave. */
  readonly level?: WishOpinionLevel;
  /** Why it was refused, when it was already sent. */
  readonly refusal?: Error;
  /** The must-haves of the user now, to name them when one more is refused. */
  readonly mustHaves: readonly Wish[];
  /** The opinion was given or withdrawn. */
  readonly onDone: () => void;
  readonly onCancel: () => void;
}

export function GiveOpinionDialog({
  wish,
  level: askedLevel,
  refusal,
  mustHaves,
  onDone,
  onCancel,
}: GiveOpinionDialogProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const change = useChangeMyOpinion(wish.tripId);
  const given = myOpinion(wish);
  const [level, setLevel] = useState(askedLevel ?? given?.level ?? WishOpinionLevel.UNSPECIFIED);
  // The refusal it opened with, until another sending.
  const error = change.isIdle ? (refusal ?? null) : change.error;
  // Kept from an opinion to another: the member corrects it or erases it (spec, "L'avis", rule 2).
  const [comment, setComment] = useState(given?.comment ?? '');

  const send = (opinion: OpinionDraft | undefined) => {
    if (!change.isPending) {
      change.mutate({ wishId: wish.wishId, opinion }, { onSuccess: onDone });
    }
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    send({ level, comment });
  };

  return (
    <Dialog
      open
      onOpenChange={(_, data) => {
        // A click beside the dialog would lose what is typed: only the Escape key and "Cancel" close it, and nothing
        // while the opinion is sent, which would hide a failure.
        if (data.type !== 'backdropClick' && !change.isPending) {
          onCancel();
        }
      }}
    >
      <DialogSurface>
        {/* noValidate: the server checks the opinion and says why it refuses one, in the user's language. */}
        <form noValidate onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{l10n.getString('wishes-opinion-title', { text: wish.text })}</DialogTitle>
            <DialogContent className={styles.content}>
              <Field label={l10n.getString('wishes-opinion')}>
                <RadioGroup
                  value={String(level)}
                  onChange={(_, data) => {
                    setLevel(OPINION_LEVELS.find((candidate) => String(candidate) === data.value) ?? level);
                  }}
                >
                  {OPINION_LEVELS.map((candidate) => (
                    <Radio
                      key={candidate}
                      value={String(candidate)}
                      label={l10n.getString(levelMessageId(candidate))}
                    />
                  ))}
                </RadioGroup>
              </Field>
              {level !== WishOpinionLevel.UNSPECIFIED && (
                <Field
                  label={l10n.getString(questionMessageId(level))}
                  required={level === WishOpinionLevel.YES_BUT}
                  hint={l10n.getString('wishes-opinion-comment-hint')}
                >
                  <Input
                    value={comment}
                    onChange={(_, data) => {
                      setComment(data.value);
                    }}
                  />
                </Field>
              )}
              <FailureBar error={error} />
              {isTooManyMustHaves(error) && mustHaves.length > 0 && (
                <>
                  <Caption1>{l10n.getString('wishes-opinion-my-must-haves')}</Caption1>
                  <WishTexts wishes={mustHaves} />
                </>
              )}
            </DialogContent>
            <DialogActions fluid>
              <Button appearance="primary" type="submit" disabledFocusable={change.isPending}>
                {l10n.getString('trips-save')}
              </Button>
              {given !== undefined && (
                <Button
                  disabledFocusable={change.isPending}
                  onClick={() => {
                    send(undefined);
                  }}
                >
                  {l10n.getString('wishes-opinion-withdraw')}
                </Button>
              )}
              <Button disabled={change.isPending} onClick={onCancel}>
                {l10n.getString('trips-cancel')}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
