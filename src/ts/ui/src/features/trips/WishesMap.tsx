// The wishes of a trip on a map: a marker for each one that has a position, but the rejected ones (spec
// docs/specs/projet-details-d-une-envie.md, "La carte des envies"). Opened on demand: each map costs the server requests.
import { Body1, Button, Caption1, makeStyles, mergeClasses, Title3, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import { WishStatus, type Wish } from '@voyager/grpc-client';

import { MapIcon } from '../../components/icons';
import { targetOfPoints } from '../maps/shownMap';
import { MapView } from '../maps/MapView';
import { useTripsStyles } from './styles';
import { kindMessageId, WISH_KINDS } from './wishKinds';
import { WishOnMap } from './WishOnMap';
import { WishPin } from './WishPin';

const useStyles = makeStyles({
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  marker: {
    display: 'block',
    padding: 0,
    border: 'none',
    backgroundColor: 'transparent',
    cursor: 'pointer',
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalL,
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
  },
});

export interface WishesMapProps {
  /** The wishes the board shows: those of the trip, or of the place it is limited to. */
  readonly wishes: readonly Wish[];
  /** Opens the page of a wish. */
  readonly onOpenWish: (wishId: string) => void;
}

export function WishesMap({ wishes, onOpenWish }: WishesMapProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [chosenId, setChosenId] = useState('');
  const chosenMarker = useRef<HTMLButtonElement>(null);

  const placed = wishes.flatMap((wish) =>
    wish.position === undefined || wish.status === WishStatus.REJECTED ? [] : [{ wish, point: wish.position }],
  );
  const chosen = placed.find(({ wish }) => wish.wishId === chosenId)?.wish;
  const kinds = WISH_KINDS.filter((kind) => placed.some(({ wish }) => wish.kind === kind));

  return (
    <section className={mergeClasses(styles.section, isOpen && shared.card)} aria-label={l10n.getString('wishes-map')}>
      {isOpen && <Title3 as="h2">{l10n.getString('wishes-map')}</Title3>}
      <div>
        <Button
          shape="circular"
          size="large"
          icon={<MapIcon />}
          aria-expanded={isOpen}
          onClick={() => {
            setIsOpen(!isOpen);
            setChosenId('');
          }}
        >
          {l10n.getString(isOpen ? 'wishes-map-close' : 'wishes-map-open')}
        </Button>
      </div>
      {isOpen && placed.length === 0 && <Body1>{l10n.getString('wishes-map-none')}</Body1>}
      {isOpen && placed.length > 0 && (
        <>
          <MapView
            start={targetOfPoints(placed.map(({ point }) => point))}
            markers={placed.map(({ wish, point }) => ({
              id: wish.wishId,
              point,
              pin: (
                <button
                  type="button"
                  className={styles.marker}
                  title={wish.text}
                  aria-label={l10n.getString('wishes-map-marker', {
                    text: wish.text,
                    kind: l10n.getString(kindMessageId(wish.kind)),
                  })}
                  onClick={(event) => {
                    chosenMarker.current = event.currentTarget;
                    setChosenId(wish.wishId);
                  }}
                >
                  <WishPin kind={wish.kind} />
                </button>
              ),
            }))}
          />
          <ul className={styles.legend} aria-label={l10n.getString('wishes-map-legend')}>
            {kinds.map((kind) => (
              <li key={kind} className={styles.legendItem}>
                <WishPin kind={kind} />
                <Caption1>{l10n.getString(kindMessageId(kind))}</Caption1>
              </li>
            ))}
          </ul>
          <div aria-live="polite">
            {chosen !== undefined && (
              <WishOnMap
                wish={chosen}
                onOpen={() => {
                  setChosenId('');
                  onOpenWish(chosen.wishId);
                }}
                onClose={() => {
                  setChosenId('');
                  chosenMarker.current?.focus();
                }}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}
