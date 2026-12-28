// The period and the duration of a wish that is a time: any member gives them, changes them and removes them, whatever the
// status of the wish (spec docs/specs/projet-details-d-une-envie.md, "La période et la durée").
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  makeStyles,
  Select,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import { WishDurationKind, type Wish } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { FailureBar } from './FailureBar';
import { useChangeTiming } from './wishesApi';
import {
  draftOf,
  DURATION_KINDS,
  durationMessageId,
  durationOf,
  monthName,
  monthPart,
  MONTHS,
  periodOf,
  readPart,
  seasonMessageId,
  seasonPart,
  SEASONS,
  type TimingDraft,
} from './wishTiming';

const useStyles = makeStyles({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
});

export interface WishTimingDialogProps {
  /** The wish as it is now: what another member gives meanwhile shows in the fields left alone. */
  readonly wish: Wish;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}

export function WishTimingDialog({ wish, onSaved, onCancel }: WishTimingDialogProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const { locale } = useAppContext();
  const change = useChangeTiming(wish.tripId);
  // Only what the user typed or chose: the period and the duration are saved together, and the one they left alone must not
  // take back what another member gave.
  const [typed, setTyped] = useState<Partial<TimingDraft>>({});
  const draft: TimingDraft = { ...draftOf(wish.period, wish.duration), ...typed };
  const set = (values: Partial<TimingDraft>) => {
    setTyped((now) => ({ ...now, ...values }));
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!change.isPending) {
      change.mutate(
        { wishId: wish.wishId, period: periodOf(draft), duration: durationOf(draft) },
        { onSuccess: onSaved },
      );
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(_, data) => {
        // As the dialog of an opinion: a click beside it would lose what is typed, and closing it while it is sent would
        // hide a failure.
        if (data.type !== 'backdropClick' && !change.isPending) {
          onCancel();
        }
      }}
    >
      <DialogSurface>
        {/* noValidate: the server checks the numbers and says why it refuses one, in the user's language. */}
        <form noValidate onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{l10n.getString('wishes-timing-title', { text: wish.text })}</DialogTitle>
            <DialogContent className={styles.content}>
              {l10n.getString('wishes-timing-intro')}
              <Field label={l10n.getString('wishes-timing-part')}>
                <Select
                  value={draft.part}
                  onChange={(_, data) => {
                    set({ part: readPart(data.value) });
                  }}
                >
                  <option value="">{l10n.getString('wishes-timing-no-part')}</option>
                  <optgroup label={l10n.getString('wishes-timing-seasons')}>
                    {SEASONS.map((season) => (
                      <option key={season} value={seasonPart(season)}>
                        {l10n.getString(seasonMessageId(season) ?? '')}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={l10n.getString('wishes-timing-months')}>
                    {MONTHS.map((month) => (
                      <option key={month} value={monthPart(month)}>
                        {monthName(locale, month)}
                      </option>
                    ))}
                  </optgroup>
                </Select>
              </Field>
              <Field label={l10n.getString('wishes-timing-year')} hint={l10n.getString('wishes-timing-year-hint')}>
                {/* Not a field of numbers: it would give what is not one as nothing, saved without a word. */}
                <Input
                  inputMode="numeric"
                  value={draft.year}
                  onChange={(_, data) => {
                    set({ year: data.value });
                  }}
                />
              </Field>
              <Field label={l10n.getString('wishes-timing-duration')}>
                <Select
                  value={String(draft.durationKind)}
                  onChange={(_, data) => {
                    set({
                      durationKind:
                        DURATION_KINDS.find((kind) => String(kind) === data.value) ?? WishDurationKind.UNSPECIFIED,
                    });
                  }}
                >
                  <option value={String(WishDurationKind.UNSPECIFIED)}>
                    {l10n.getString('wishes-timing-no-duration')}
                  </option>
                  {DURATION_KINDS.map((kind) => (
                    <option key={kind} value={String(kind)}>
                      {l10n.getString(durationMessageId(kind) ?? '')}
                    </option>
                  ))}
                </Select>
              </Field>
              {draft.durationKind === WishDurationKind.DAYS && (
                <Field
                  label={l10n.getString('wishes-timing-days')}
                  required
                  hint={l10n.getString('wishes-timing-days-hint')}
                >
                  <Input
                    inputMode="numeric"
                    value={draft.days}
                    onChange={(_, data) => {
                      set({ days: data.value });
                    }}
                  />
                </Field>
              )}
              <FailureBar error={change.error} />
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" type="submit" disabledFocusable={change.isPending}>
                {l10n.getString('trips-save')}
              </Button>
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
