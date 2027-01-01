// Limits the board to a place and the wishes attached to it (spec docs/specs/projet-page-du-voyage.md, "Les colonnes",
// rule 5).
import { makeStyles, mergeClasses, Select, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish } from '@voyager/grpc-client';

import { PlaceIcon } from '../../components/icons';
import { BOARD_TOOL_HEIGHT, useTripsStyles } from './styles';

const useStyles = makeStyles({
  filter: {
    display: 'flex',
    alignItems: 'center',
    boxSizing: 'border-box',
    height: BOARD_TOOL_HEIGHT,
    // Only seen in the high contrast of Windows, which hides the background and the shadow.
    border: `${tokens.strokeWidthThin} solid transparent`,
    paddingInline: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    fontSize: tokens.fontSizeBase500,
  },
  // A very long name must not push the field of the new wish away.
  places: {
    maxWidth: '240px',
    '::after': { display: 'none' },
  },
  select: {
    border: 'none',
    textOverflow: 'ellipsis',
  },
});

export interface PlaceFilterProps {
  readonly places: readonly Wish[];
  /** The place the board is limited to; empty for all. */
  readonly chosenId: string;
  readonly onChoose: (placeId: string) => void;
}

export function PlaceFilter({ places, chosenId, onChoose }: PlaceFilterProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  return (
    <div className={mergeClasses(shared.roundField, styles.filter)}>
      <PlaceIcon aria-hidden />
      <Select
        appearance="filled-lighter"
        size="large"
        className={styles.places}
        select={{ className: styles.select }}
        aria-label={l10n.getString('wishes-limit')}
        value={chosenId}
        onChange={(_, data) => {
          onChoose(data.value);
        }}
      >
        <option value="">{l10n.getString('wishes-limit-none')}</option>
        {places.map((place) => (
          <option key={place.wishId} value={place.wishId}>
            {place.text}
          </option>
        ))}
      </Select>
    </div>
  );
}
