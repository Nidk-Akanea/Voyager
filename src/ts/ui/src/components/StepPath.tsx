// A path of steps linked by dots, with the one on screen: the moments of the trips, the stages of a trip. Only the step on
// screen has a view for now: the others are to come, and do not open.
import {
  Caption1,
  makeStyles,
  mergeClasses,
  Text,
  tokens,
  Tooltip,
  useArrowNavigationGroup,
} from '@fluentui/react-components';
import type { FluentIcon } from '@fluentui/react-icons';

import { useOnBackdropClass } from '../app/ambience/onBackdrop';

const PLACE_SIZE = '44px';
// How far from the middle of a step the path stops, clear of its place.
const PATH_MARGIN = '32px';

const useStyles = makeStyles({
  steps: {
    display: 'grid',
    justifyContent: 'center',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  step: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    // The path from the previous step to this one.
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
  content: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    maxWidth: '100%',
    textAlign: 'center',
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
  // A step that says more on hover: a button, for the keyboard to reach it, that looks like the text it holds.
  unopened: {
    border: 'none',
    padding: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    cursor: 'default',
    borderRadius: tokens.borderRadiusMedium,
    ':focus-visible': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
  },
});

export interface PathStep {
  readonly id: string;
  readonly name: string;
  readonly Icon: FluentIcon;
  /** Written under its name. */
  readonly caption?: string;
  /** Its name in full, for a step that says more on hover, to the keyboard and to screen readers. */
  readonly fullName?: string;
}

export interface StepPathProps {
  readonly label: string;
  readonly steps: readonly PathStep[];
  readonly shownId: string;
  /** What the step on screen is: one of a series, or simply the one shown. */
  readonly current: 'step' | 'true';
  /** How wide a step gets; all the page by default. */
  readonly maxStepWidth?: string;
}

export function StepPath({ label, steps, shownId, current, maxStepWidth = '1fr' }: StepPathProps) {
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  // A single stop for the Tab key, then the arrows: the path must not stand between the keyboard and the page.
  const arrows = useArrowNavigationGroup({ axis: 'horizontal' });
  return (
    <nav className={onBackdrop} aria-label={label}>
      <ol
        {...arrows}
        className={styles.steps}
        style={{ gridTemplateColumns: `repeat(${String(steps.length)}, minmax(0, ${maxStepWidth}))` }}
      >
        {steps.map(({ id, name, Icon, caption, fullName }) => {
          const isShown = id === shownId;
          const content = (
            <>
              <span className={mergeClasses(styles.place, isShown && styles.shownPlace)}>
                <Icon aria-hidden />
              </span>
              <Text weight={isShown ? 'semibold' : 'regular'}>{name}</Text>
              {caption !== undefined && <Caption1>{caption}</Caption1>}
            </>
          );
          return (
            <li key={id} className={styles.step} aria-current={isShown ? current : undefined}>
              {fullName === undefined ? (
                <div className={styles.content}>{content}</div>
              ) : (
                <Tooltip content={fullName} relationship="label">
                  <button type="button" aria-disabled className={mergeClasses(styles.content, styles.unopened)}>
                    {content}
                  </button>
                </Tooltip>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
