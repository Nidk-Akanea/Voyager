// The period and the duration of a wish that is a time, on its page (spec docs/specs/projet-details-d-une-envie.md, "La
// période et la durée").
import { Body1, Field, Input, Select } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishDurationKind } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import type { WishPageWork } from './useWishPage';
import { shownPart } from './wishEdits';
import { WishPart } from './WishPart';
import {
  DURATION_KINDS,
  durationMessageId,
  monthName,
  monthPart,
  MONTHS,
  readPart,
  seasonMessageId,
  seasonPart,
  SEASONS,
} from './wishTiming';
import { WishTimingText } from './WishTimingText';

export function WishTimingFields({ work }: { readonly work: WishPageWork }) {
  const { l10n } = useLocalization();
  const { locale } = useAppContext();
  const { wish, edits } = work;
  const period = shownPart(wish, edits, 'period');
  const duration = shownPart(wish, edits, 'duration');

  return (
    <>
      <Body1>{l10n.getString('wishes-timing-intro')}</Body1>
      <WishPart
        work={work}
        name="period"
        now={wish.period === undefined ? undefined : <WishTimingText period={wish.period} />}
      >
        <Field label={l10n.getString('wishes-timing-part')}>
          <Select
            value={period.part}
            onChange={(_, { value }) => {
              work.edit('period', { ...period, part: readPart(value) });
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
            value={period.year}
            onChange={(_, { value }) => {
              work.edit('period', { ...period, year: value });
            }}
          />
        </Field>
      </WishPart>
      <WishPart
        work={work}
        name="duration"
        now={wish.duration === undefined ? undefined : <WishTimingText duration={wish.duration} />}
      >
        <Field label={l10n.getString('wishes-timing-duration')}>
          <Select
            value={String(duration.durationKind)}
            onChange={(_, { value }) => {
              work.edit('duration', {
                ...duration,
                durationKind: DURATION_KINDS.find((kind) => String(kind) === value) ?? WishDurationKind.UNSPECIFIED,
              });
            }}
          >
            <option value={String(WishDurationKind.UNSPECIFIED)}>{l10n.getString('wishes-timing-no-duration')}</option>
            {DURATION_KINDS.map((kind) => (
              <option key={kind} value={String(kind)}>
                {l10n.getString(durationMessageId(kind) ?? '')}
              </option>
            ))}
          </Select>
        </Field>
        {duration.durationKind === WishDurationKind.DAYS && (
          <Field label={l10n.getString('wishes-timing-days')} required hint={l10n.getString('wishes-timing-days-hint')}>
            <Input
              inputMode="numeric"
              value={duration.days}
              onChange={(_, { value }) => {
                work.edit('duration', { ...duration, days: value });
              }}
            />
          </Field>
        )}
      </WishPart>
    </>
  );
}
