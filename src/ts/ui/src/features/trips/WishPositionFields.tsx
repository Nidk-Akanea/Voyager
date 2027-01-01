// The position of a wish, on its page: a member gives it by clicking on the map or by pasting its coordinates, changes it
// and removes it (spec docs/specs/projet-details-d-une-envie.md, "La position"). The map opens on demand: each one costs
// the server requests.
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useMemo, useRef, useState } from 'react';

import { formatPoint, type MapPoint } from '../maps/mapPoint';
import { MapView } from '../maps/MapView';
import { targetOfPoints, type MapTarget } from '../maps/shownMap';
import { GoogleMapsLink } from './GoogleMapsLink';
import { useTripsStyles } from './styles';
import type { WishPageWork } from './useWishPage';
import { currentPart, shownPart } from './wishEdits';
import { WishPart } from './WishPart';
import { WishPin } from './WishPin';

export interface WishPositionFieldsProps {
  readonly work: WishPageWork;
  /** The positions of the other wishes of the trip: the map opens there when this one has none. */
  readonly others: readonly MapPoint[];
}

export function WishPositionFields({ work, others }: WishPositionFieldsProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const { wish, edits } = work;
  const [start, setStart] = useState<{ readonly target: MapTarget | undefined; readonly saved: string }>();
  // The last point given on the map: only the server reads what is typed.
  const [clicked, setClicked] = useState<MapPoint>();
  const field = useRef<HTMLInputElement>(null);

  const saved = currentPart(wish, 'position');
  const coordinates = shownPart(wish, edits, 'position');
  const isClicked = clicked !== undefined && formatPoint(clicked) === coordinates;
  const point = isClicked ? clicked : coordinates === saved ? wish.position : undefined;

  // Once typed coordinates are saved, the map goes there.
  const isMoved = start !== undefined && saved !== start.saved && !isClicked;
  const { latitude, longitude } = wish.position ?? {};
  const goTo = useMemo(
    () =>
      isMoved && latitude !== undefined && longitude !== undefined ? { point: { latitude, longitude } } : undefined,
    [isMoved, latitude, longitude],
  );

  return (
    <WishPart work={work} name="position" now={saved === '' ? undefined : saved}>
      <Field
        label={l10n.getString('wishes-position-coordinates')}
        hint={l10n.getString('wishes-position-coordinates-hint')}
      >
        <Input
          ref={field}
          value={coordinates}
          onChange={(_, { value }) => {
            work.edit('position', value);
          }}
        />
      </Field>
      <div className={styles.row}>
        <Button
          size="small"
          aria-expanded={start !== undefined}
          onClick={() => {
            setStart(
              start === undefined
                ? { target: targetOfPoints(wish.position === undefined ? others : [wish.position]), saved }
                : undefined,
            );
          }}
        >
          {l10n.getString(start === undefined ? 'wishes-position-open-map' : 'wishes-map-close')}
        </Button>
        {coordinates !== '' && (
          <Button
            size="small"
            onClick={() => {
              work.edit('position', '');
              // The button goes with the position.
              field.current?.focus();
            }}
          >
            {l10n.getString('wishes-position-remove')}
          </Button>
        )}
      </div>
      {start !== undefined && (
        <MapView
          markers={point === undefined ? [] : [{ id: wish.wishId, point, pin: <WishPin kind={wish.kind} /> }]}
          start={start.target}
          goTo={goTo}
          // What is given while the page is saved would be lost.
          onPoint={
            work.isSaving
              ? undefined
              : (given) => {
                  setClicked(given);
                  work.edit('position', formatPoint(given));
                }
          }
        />
      )}
      {wish.position !== undefined && <GoogleMapsLink point={wish.position} />}
    </WishPart>
  );
}
