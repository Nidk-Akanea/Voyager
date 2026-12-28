// A map with its search and its notices, or why there is none (spec docs/specs/projet-details-d-une-envie.md, "La carte
// des envies", rules 4 to 6): the screen around it works all the same.
import { Caption1, Link, makeStyles, Radio, RadioGroup, Spinner, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { lazy, Suspense, useCallback, useMemo, useState } from 'react';

import { MapStyle } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';
import type { CanvasMarker } from './MapCanvas';
import { MapFailure } from './MapFailure';
import type { MapPoint } from './mapPoint';
import { useMap } from './mapsApi';
import { createTileLoader } from './mapTiles';
import { noticesOf, targetOfPlace, type MapTarget, type ShownView } from './shownMap';
import { PlaceSearch } from './PlaceSearch';

// Loaded when a map opens: it is as large as the rest of the app.
const MapCanvas = lazy(async () => ({ default: (await import('./MapCanvas')).MapCanvas }));

const useStyles = makeStyles({
  view: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
  canvas: {
    height: '400px',
    maxHeight: '60vh',
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`,
  },
});

export interface MapViewProps {
  readonly markers: readonly CanvasMarker[];
  /** What the map opens on; the world without it. */
  readonly start: MapTarget | undefined;
  /** Where the map goes each time this is another object. */
  readonly goTo?: MapTarget;
  /** The user clicks a point, or moves the marker; without it, the map is only looked at. */
  readonly onPoint?: (point: MapPoint) => void;
}

export function MapView({ markers, start, goTo, onPoint }: MapViewProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const { clients, locale } = useAppContext();
  const map = useMap();
  const [style, setStyle] = useState(MapStyle.STREETS);
  const [view, setView] = useState<ShownView>();
  // What did not come, and how many times the user asked for it again.
  const [failure, setFailure] = useState<{ readonly error: unknown }>();
  const [attempt, setAttempt] = useState(0);
  // Where the map goes: the last thing the screen or the search asked for.
  const [asked, setAsked] = useState(goTo);
  const [target, setTarget] = useState(goTo);
  if (goTo !== undefined && goTo !== asked) {
    setAsked(goTo);
    setTarget(goTo);
  }
  const loadTile = useMemo(() => createTileLoader(clients, locale), [clients, locale]);
  const showFailure = useCallback((error: unknown) => {
    setFailure({ error });
  }, []);

  // An open map stays when it cannot be read again.
  if (map.data === undefined) {
    return map.isError ? (
      <MapFailure error={map.error} onRetry={() => void map.refetch()} />
    ) : (
      <Spinner label={l10n.getString('maps-loading')} />
    );
  }

  const { copyright, termsAddress, notices } = map.data;
  const named = view === undefined ? [] : noticesOf(notices, style, view);
  return (
    <div className={styles.view}>
      <PlaceSearch
        onChoose={(place) => {
          setTarget(targetOfPlace(place) ?? target);
        }}
      />
      <RadioGroup
        layout="horizontal"
        aria-label={l10n.getString('maps-style')}
        value={String(style)}
        onChange={(_, data) => {
          setStyle(data.value === String(MapStyle.SATELLITE) ? MapStyle.SATELLITE : MapStyle.STREETS);
          setFailure(undefined);
        }}
      >
        <Radio value={String(MapStyle.STREETS)} label={l10n.getString('maps-style-streets')} />
        <Radio value={String(MapStyle.SATELLITE)} label={l10n.getString('maps-style-satellite')} />
      </RadioGroup>
      {failure !== undefined && (
        <MapFailure
          error={failure.error}
          onRetry={() => {
            setFailure(undefined);
            setAttempt(attempt + 1);
          }}
        />
      )}
      <div className={styles.canvas}>
        <Suspense fallback={<Spinner label={l10n.getString('maps-loading')} />}>
          <MapCanvas
            loadTile={loadTile}
            style={style}
            attempt={attempt}
            markers={markers}
            start={start}
            goTo={target}
            onPoint={onPoint}
            onView={setView}
            onFailure={showFailure}
          />
        </Suspense>
      </div>
      {/* Whom the provider asks to name: always in sight, and leading to its terms. */}
      <Caption1>
        <Link href={termsAddress} target="_blank" rel="noreferrer">
          {[copyright, ...named].join(', ')}
        </Link>
      </Caption1>
    </div>
  );
}
