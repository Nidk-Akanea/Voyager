// A traveler in a list: avatar, the name shown, and what else is known of them, in full (spec, the traveler, rule 5).
import { Badge, Body1, Caption1, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { ReactNode } from 'react';

import type { Traveler } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import { shownName } from './api';
import { formatCalendarDate } from './calendarDate';
import { TravelerAvatar } from './TravelerAvatar';

const useStyles = makeStyles({
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    paddingBlock: tokens.spacingVerticalS,
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
  },
  description: {
    whiteSpace: 'pre-line',
  },
  actions: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
  },
});

export function TravelerRow({ traveler, actions }: { readonly traveler: Traveler; readonly actions?: ReactNode }) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const { locale } = useAppContext();
  const name = shownName(traveler);

  return (
    <li className={styles.row} aria-label={name}>
      <TravelerAvatar traveler={traveler} />
      <div className={styles.text}>
        <Body1>
          {name}{' '}
          {traveler.isProfile && traveler.isMine && (
            <Badge appearance="tint">{l10n.getString('trips-traveler-me')}</Badge>
          )}
        </Body1>
        {traveler.nickname !== '' && <Caption1>{traveler.name}</Caption1>}
        {traveler.birthDate !== undefined && (
          <Caption1>
            {l10n.getString('trips-traveler-born-on', { date: formatCalendarDate(traveler.birthDate, locale) })}
          </Caption1>
        )}
        {traveler.description !== '' && <Caption1 className={styles.description}>{traveler.description}</Caption1>}
      </div>
      {actions !== undefined && <div className={styles.actions}>{actions}</div>}
    </li>
  );
}
