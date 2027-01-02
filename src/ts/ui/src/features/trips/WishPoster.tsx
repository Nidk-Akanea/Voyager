// The card of a wish the group works on: a poster, with its image and the large transparent logo of its type. Without an
// image, it shows that of the trip, in the color of the type (spec docs/specs/projet-page-du-voyage.md, "Les cartes").
import { Body1, Button, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useContext } from 'react';

import { WishImageSize, WishStatus } from '@voyager/grpc-client';

import { BackdropUrlContext } from '../../app/ambience/ambienceContext';
import { SelectedIcon } from '../../components/icons';
import {
  LOGO_MARGIN,
  LOGO_OPACITY,
  LOGO_SHADE,
  LOGO_SIZE,
  POSTER_SHADE,
  SHADE_COLOR,
  SHADE_RISE,
  TINT_OPACITY,
} from './posterShade';
import { HIGH_CONTRAST } from './styles';
import { useWishDetail } from './useWishDetail';
import { useWishPicture } from './useWishPicture';
import type { WishCardContentProps } from './WishCard';
import { WishCardMenu } from './WishCardMenu';
import { WishCardTitle } from './WishCardTitle';
import { WishConcernsButton } from './WishConcernsButton';
import { posterColor } from './wishKindLooks';
import { kindMessageId } from './wishKinds';
import { WishKindSign } from './WishKindSign';
import { WishMembers } from './WishMembers';
import { WishOpinionChoice } from './WishOpinionChoice';
import { myOpinion } from './wishStanding';

/** What is left between the logo and the edges, beside the padding of what holds it: its shade is drawn for that place. */
const LOGO_INSET = `calc(${String(LOGO_MARGIN)}px - ${tokens.spacingHorizontalM})`;

const useStyles = makeStyles({
  poster: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    // Taller only for the whole of a name so long that it would not fit.
    minHeight: '300px',
    backgroundColor: `rgb(${SHADE_COLOR.join(', ')})`,
    color: tokens.colorNeutralForegroundStaticInverted,
  },
  layer: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    [HIGH_CONTRAST]: { display: 'none' },
  },
  // As behind the page.
  ofTrip: {
    objectPosition: 'center bottom',
  },
  logoShade: {
    backgroundImage: LOGO_SHADE,
  },
  top: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalS,
    padding: tokens.spacingHorizontalM,
  },
  logo: {
    display: 'flex',
    margin: `${LOGO_INSET} 0 0 ${LOGO_INSET}`,
    fontSize: `${String(LOGO_SIZE)}px`,
    opacity: LOGO_OPACITY,
  },
  // In a narrow column, what selects the wish goes under the menu.
  actions: {
    display: 'flex',
    flexWrap: 'wrap-reverse',
    justifyContent: 'flex-end',
    flexGrow: 1,
    minWidth: 0,
    gap: tokens.spacingHorizontalS,
  },
  // On the image: a background of its own.
  menu: {
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
  },
  texts: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingHorizontalL,
    paddingTop: SHADE_RISE,
    backgroundImage: POSTER_SHADE,
    // For the five opinions to stay side by side.
    '@container (max-width: 210px)': { paddingInline: tokens.spacingHorizontalM },
    [HIGH_CONTRAST]: { backgroundImage: 'none' },
  },
  title: {
    fontSize: tokens.fontSizeBase500,
    lineHeight: tokens.lineHeightBase500,
  },
  standing: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalS,
    marginTop: tokens.spacingVerticalXS,
  },
});

export function WishPoster({ wish, destinations, onOpen, opinion, menu }: WishCardContentProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [ref, picture] = useWishPicture<HTMLDivElement>(wish, WishImageSize.FULL);
  const ofTripUrl = useContext(BackdropUrlContext);
  const detail = useWishDetail(wish, destinations);

  return (
    <div ref={ref} className={styles.poster}>
      {picture.url !== undefined && (
        <img className={styles.layer} src={picture.url} alt="" draggable={false} onError={picture.onError} />
      )}
      {picture.isMissing ? (
        <>
          {ofTripUrl !== undefined && (
            <img className={mergeClasses(styles.layer, styles.ofTrip)} src={ofTripUrl} alt="" draggable={false} />
          )}
          <div
            className={styles.layer}
            style={{ backgroundColor: posterColor(wish.kind), opacity: TINT_OPACITY }}
            aria-hidden
          />
        </>
      ) : (
        <div className={mergeClasses(styles.layer, styles.logoShade)} aria-hidden />
      )}
      <div className={styles.top}>
        {/* Inaccessible: the name of the wish gives it to the keyboard and to screen readers. */}
        <Tooltip content={l10n.getString(kindMessageId(wish.kind))} relationship="inaccessible">
          <span className={styles.logo}>
            <WishKindSign kind={wish.kind} />
          </span>
        </Tooltip>
        <div className={styles.actions}>
          {wish.isReadyToSelect === true && (
            <Button
              shape="circular"
              icon={<SelectedIcon />}
              disabledFocusable={menu.arranging}
              onClick={() => {
                menu.onMove(WishStatus.SELECTED);
              }}
            >
              {l10n.getString('wishes-select-now')}
            </Button>
          )}
          <WishCardMenu {...menu} className={styles.menu} />
        </div>
      </div>
      <div className={styles.texts}>
        <WishCardTitle wish={wish} className={styles.title} onOpen={onOpen} />
        {detail !== '' && <Body1>{detail}</Body1>}
        <div className={styles.standing}>
          {myOpinion(wish) === undefined ? (
            <WishOpinionChoice {...opinion} wish={wish} />
          ) : (
            wish.agreement !== undefined && <WishMembers agreement={wish.agreement} size={28} onClick={onOpen} />
          )}
          {wish.concerns.length > 0 && <WishConcernsButton concerns={wish.concerns} onClick={onOpen} />}
        </div>
      </div>
    </div>
  );
}
