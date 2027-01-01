// The poster of a trip the group prepares: its image, its name, where it stands and its travelers; a click anywhere opens
// it (spec docs/specs/projet-accueil.md, "L'affiche"). What it only shows by icons is written out on hover and to the
// keyboard, like the end of a long name.
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { TravelerSummary, Trip } from '@voyager/grpc-client';

import { OpinionIcon } from '../../components/icons';
import { POSTER_SHADE, SHADE_COLOR, SHADE_RISE } from './posterShade';
import { CURRENT_STAGE, STAGE_NAMES, TRIP_STAGES } from './stages';
import { TravelerAvatar } from './TravelerAvatar';
import { usePosterImage } from './usePosterImage';

const AVATAR_SIZE = 28;
/** The most avatars; the others are counted, when there are more than one. */
const MOST_AVATARS = 4;
const DOT_SIZE = '6px';
const CURRENT_DOT_SIZE = '12px';

// The parts of a poster that change while the user points at it or reaches it with the keyboard.
const IMAGE = 'voyager-poster-image';
const NAME = 'voyager-poster-name';
/** Always read by screen readers; seen only then. */
const WRITTEN_OUT = 'voyager-poster-written-out';

/** A part of a poster the user points at or reaches with the keyboard. Two selectors: Griffel cuts ":is(a, b)" in two. */
function whenLookedAt(part: string): string {
  return `&:hover .${part}, &:focus-visible .${part}`;
}

const useStyles = makeStyles({
  poster: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    boxSizing: 'border-box',
    width: '100%',
    // Taller only for the whole of a name so long that it would not fit.
    minHeight: '400px',
    padding: 0,
    overflow: 'hidden',
    border: 'none',
    borderRadius: tokens.borderRadius3XLarge,
    boxShadow: tokens.shadow8,
    backgroundColor: `rgb(${SHADE_COLOR.join(', ')})`,
    color: tokens.colorNeutralForegroundStaticInverted,
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    textAlign: 'start',
    cursor: 'pointer',
    ':focus-visible': {
      outline: `3px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '3px',
    },
    [whenLookedAt(WRITTEN_OUT)]: {
      position: 'static',
      width: 'auto',
      height: 'auto',
      clipPath: 'none',
      whiteSpace: 'normal',
    },
    // The whole name.
    [whenLookedAt(NAME)]: { WebkitLineClamp: 'none' },
    '@media (prefers-reduced-motion: no-preference)': {
      [whenLookedAt(IMAGE)]: { transform: 'scale(1.05)' },
    },
  },
  image: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    '@media (prefers-reduced-motion: no-preference)': {
      transitionProperty: 'transform',
      transitionDuration: tokens.durationSlower,
      transitionTimingFunction: tokens.curveEasyEase,
    },
  },
  texts: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    paddingTop: SHADE_RISE,
    backgroundImage: POSTER_SHADE,
  },
  name: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '3',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
    fontSize: tokens.fontSizeBase600,
    lineHeight: tokens.lineHeightBase600,
    fontWeight: tokens.fontWeightBold,
  },
  stage: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
  },
  dot: {
    boxSizing: 'border-box',
    flexShrink: 0,
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: 'currentcolor',
    opacity: 0.6,
  },
  currentDot: {
    width: CURRENT_DOT_SIZE,
    height: CURRENT_DOT_SIZE,
    opacity: 1,
  },
  stageName: {
    marginInlineStart: tokens.spacingHorizontalXS,
  },
  writtenOut: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
  people: {
    display: 'flex',
    alignItems: 'center',
    minHeight: `${String(AVATAR_SIZE)}px`,
  },
  avatar: {
    display: 'flex',
    borderRadius: tokens.borderRadiusCircular,
    border: `${tokens.strokeWidthThick} solid ${tokens.colorNeutralForegroundStaticInverted}`,
    ':not(:first-child)': { marginInlineStart: '-10px' },
  },
  moreTravelers: {
    marginInlineStart: tokens.spacingHorizontalXS,
  },
  opinions: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXXS,
    marginInlineStart: 'auto',
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
  },
});

export interface TripPosterProps {
  readonly trip: Trip;
  readonly travelers: readonly TravelerSummary[];
  /** How many of its wishes await the opinion of the user. */
  readonly awaitedOpinions: number;
  readonly onOpen: () => void;
}

export function TripPoster({ trip, travelers, awaitedOpinions, onOpen }: TripPosterProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const image = usePosterImage(trip);
  const writtenOut = mergeClasses(WRITTEN_OUT, styles.writtenOut);
  // One more avatar takes no more room than "+1".
  const shownCount = travelers.length > MOST_AVATARS + 1 ? MOST_AVATARS : travelers.length;

  return (
    <button type="button" className={styles.poster} onClick={onOpen}>
      {image.url !== undefined && (
        <img className={mergeClasses(IMAGE, styles.image)} src={image.url} alt="" onError={image.onError} />
      )}
      <span className={styles.texts}>
        <span className={mergeClasses(NAME, styles.name)}>{trip.name}</span>
        <span className={styles.stage}>
          {TRIP_STAGES.map((stage) => (
            <span
              key={stage}
              className={mergeClasses(styles.dot, stage === CURRENT_STAGE && styles.currentDot)}
              aria-hidden
            />
          ))}
          <span className={styles.stageName}>{l10n.getString(STAGE_NAMES[CURRENT_STAGE])}</span>
        </span>
        <span className={writtenOut}>{l10n.getString('trips-trips-traveler-count', { count: travelers.length })}</span>
        {awaitedOpinions > 0 && (
          <span className={writtenOut}>
            {l10n.getString('trips-poster-awaited-opinions', { count: awaitedOpinions })}
          </span>
        )}
        <span className={styles.people} aria-hidden>
          {travelers.slice(0, shownCount).map((traveler) => (
            <span key={traveler.travelerId} className={styles.avatar}>
              <TravelerAvatar traveler={traveler} size={AVATAR_SIZE} />
            </span>
          ))}
          {travelers.length > shownCount && (
            <span className={styles.moreTravelers}>+{travelers.length - shownCount}</span>
          )}
          {awaitedOpinions > 0 && (
            <span className={styles.opinions}>
              <OpinionIcon />
              {awaitedOpinions}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
