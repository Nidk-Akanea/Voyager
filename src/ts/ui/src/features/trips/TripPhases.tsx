// The path of the three moments of the trips, above them: those the group prepares, those ready to leave and those done
// (spec docs/specs/projet-accueil.md, "L'accueil", rule 1). Only the first has a view for now: the others say that they
// are to come, and do not open.
import { Caption1, makeStyles, mergeClasses, Text, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { DoneIcon, PreparingIcon, ReadyIcon } from '../../components/icons';

const PHASES = [
  { phase: 'preparing', name: 'trips-phase-preparing', Icon: PreparingIcon },
  { phase: 'ready', name: 'trips-phase-ready', Icon: ReadyIcon },
  { phase: 'done', name: 'trips-phase-done', Icon: DoneIcon },
] as const;

const SHOWN_PHASE = 'preparing';
const PLACE_SIZE = '44px';
// How far from the middle of a moment the path stops, clear of its place.
const PATH_MARGIN = '32px';

const useStyles = makeStyles({
  phases: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 200px))',
    justifyContent: 'center',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
    paddingBottom: tokens.spacingVerticalL,
  },
  phase: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    // The path from the previous moment to this one.
    ':not(:first-child)::before': {
      content: '""',
      position: 'absolute',
      top: `calc(${PLACE_SIZE} / 2)`,
      insetInlineEnd: `calc(50% + ${PATH_MARGIN})`,
      width: `calc(100% - 2 * ${PATH_MARGIN})`,
      borderTop: `${tokens.strokeWidthThick} dotted ${tokens.colorNeutralStrokeAccessible}`,
      transform: 'translateY(-50%)',
    },
  },
  place: {
    display: 'grid',
    placeItems: 'center',
    boxSizing: 'border-box',
    width: PLACE_SIZE,
    height: PLACE_SIZE,
    marginBottom: tokens.spacingVerticalXS,
    borderRadius: tokens.borderRadiusCircular,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStrokeAccessible}`,
    backgroundColor: tokens.colorNeutralBackground1,
    fontSize: tokens.fontSizeBase500,
  },
  shownPlace: {
    border: `${tokens.strokeWidthThin} solid transparent`,
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
  },
});

export interface TripPhasesProps {
  /** How many trips the group prepares. */
  readonly preparingCount: number;
}

export function TripPhases({ preparingCount }: TripPhasesProps) {
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  return (
    <nav className={onBackdrop} aria-label={l10n.getString('trips-phases')}>
      <ol className={styles.phases}>
        {PHASES.map(({ phase, name, Icon }) => {
          const isShown = phase === SHOWN_PHASE;
          return (
            <li key={phase} className={styles.phase} aria-current={isShown ? 'true' : undefined}>
              <span className={mergeClasses(styles.place, isShown && styles.shownPlace)}>
                <Icon aria-hidden />
              </span>
              <Text weight={isShown ? 'semibold' : 'regular'}>{l10n.getString(name)}</Text>
              <Caption1>
                {isShown
                  ? l10n.getString('trips-phase-trip-count', { count: preparingCount })
                  : l10n.getString('trips-stage-to-come')}
              </Caption1>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
