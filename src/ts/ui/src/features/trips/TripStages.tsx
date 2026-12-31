// The path of the stages of a trip, from its draft to its review, with the one on screen (spec of the design, "Le chemin
// des étapes"). Only the draft has a view for now: the others say that they are to come, and do not open.
import { Caption1, makeStyles, mergeClasses, Text, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { STAGE_NAMES, TRIP_STAGES, type TripStage } from './stages';

const DOT_SIZE = '12px';
const SHOWN_DOT_SIZE = '20px';
// How far from the middle of a stage the path stops, clear of its dot.
const PATH_MARGIN = '16px';

const useStyles = makeStyles({
  stages: {
    display: 'grid',
    // One column per stage, all of the same width.
    gridAutoFlow: 'column',
    gridAutoColumns: 'minmax(0, 1fr)',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  stage: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    // The path from the previous stage to this one.
    ':not(:first-child)::before': {
      content: '""',
      position: 'absolute',
      top: `calc(${SHOWN_DOT_SIZE} / 2)`,
      insetInlineEnd: `calc(50% + ${PATH_MARGIN})`,
      width: `calc(100% - 2 * ${PATH_MARGIN})`,
      borderTop: `${tokens.strokeWidthThick} dotted ${tokens.colorNeutralStrokeAccessible}`,
      transform: 'translateY(-50%)',
    },
  },
  place: {
    display: 'flex',
    alignItems: 'center',
    height: SHOWN_DOT_SIZE,
    marginBottom: tokens.spacingVerticalXS,
  },
  dot: {
    boxSizing: 'border-box',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: tokens.borderRadiusCircular,
    border: `${tokens.strokeWidthThick} solid ${tokens.colorNeutralStrokeAccessible}`,
  },
  shownDot: {
    width: SHOWN_DOT_SIZE,
    height: SHOWN_DOT_SIZE,
    border: `6px solid ${tokens.colorBrandStroke1}`,
  },
  toCome: {
    color: tokens.colorNeutralForeground3,
  },
});

export function TripStages({ shown }: { readonly shown: TripStage }) {
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  return (
    <nav className={onBackdrop} aria-label={l10n.getString('trips-stages')}>
      <ol className={styles.stages}>
        {TRIP_STAGES.map((stage) => {
          const isShown = stage === shown;
          return (
            <li key={stage} className={styles.stage} aria-current={isShown ? 'step' : undefined}>
              <span className={styles.place}>
                <span className={mergeClasses(styles.dot, isShown && styles.shownDot)} />
              </span>
              <Text weight={isShown ? 'semibold' : 'regular'}>{l10n.getString(STAGE_NAMES[stage])}</Text>
              {!isShown && <Caption1 className={styles.toCome}>{l10n.getString('trips-stage-to-come')}</Caption1>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
