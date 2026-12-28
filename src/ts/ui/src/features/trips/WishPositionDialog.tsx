// The position of a wish: any member gives it by clicking on the map or by pasting its coordinates, changes it and removes
// it, whatever the status of the wish (spec docs/specs/projet-details-d-une-envie.md, "La position").
import { Button, Field, Input } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useMemo, useRef, useState, type SyntheticEvent } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { formatPoint, type MapPoint } from '../maps/mapPoint';
import { targetOfPoints } from '../maps/shownMap';
import { MapView } from '../maps/MapView';
import { FailureBar } from './FailureBar';
import { GoogleMapsLink } from './GoogleMapsLink';
import { ItemRemovalConfirmation } from './ItemRemovalConfirmation';
import { useTripsStyles } from './styles';
import { useReturnToItem } from './useReturnToItem';
import { useChangePosition } from './wishesApi';
import { WishItemsDialog } from './WishItemsDialog';
import { WishPin } from './WishPin';

const NO_ITEMS: readonly unknown[] = [];

/** What the user gives and has not saved yet. */
interface PositionDraft {
  readonly coordinates: string;
  /** Where it is, when it comes from the map: only the server reads what is typed. */
  readonly point?: MapPoint;
}

export interface WishPositionDialogProps {
  /** The wish as it is now: the dialog follows what the other members do. */
  readonly wish: Wish;
  /** The positions of the other wishes of the trip: the map opens there when this one has none. */
  readonly others: readonly MapPoint[];
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishPositionDialog({ wish, others, readError, onReadAgain, onClose }: WishPositionDialogProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const change = useChangePosition(wish.tripId);
  const [draft, setDraft] = useState<PositionDraft>();
  const [removing, setRemoving] = useState(false);
  // The position typed coordinates replace: the map goes to the new one once the server read them.
  const [typedOver, setTypedOver] = useState<{ readonly position: MapPoint | undefined }>();
  const [start] = useState(() => targetOfPoints(wish.position === undefined ? others : [wish.position]));
  const field = useRef<HTMLInputElement>(null);
  const { closeButton, returnTo } = useReturnToItem(NO_ITEMS);

  const saved = wish.position === undefined ? '' : formatPoint(wish.position);
  const coordinates = draft?.coordinates ?? saved;
  const point = draft === undefined ? wish.position : draft.point;

  const { latitude, longitude } = wish.position ?? {};
  const isTypedOver = typedOver !== undefined && typedOver.position !== wish.position;
  const goTo = useMemo(
    () =>
      isTypedOver && latitude !== undefined && longitude !== undefined ? { point: { latitude, longitude } } : undefined,
    [isTypedOver, latitude, longitude],
  );

  const save = (event: SyntheticEvent) => {
    event.preventDefault();
    if (change.isPending) {
      return;
    }
    setTypedOver(draft !== undefined && draft.point === undefined ? { position: wish.position } : undefined);
    change.mutate(
      { wishId: wish.wishId, coordinates },
      {
        onSuccess: () => {
          setDraft(undefined);
        },
      },
    );
  };
  const stopRemoving = () => {
    change.reset();
    setRemoving(false);
    returnTo({});
  };

  return (
    <WishItemsDialog
      title={l10n.getString('wishes-position-title', { text: wish.text })}
      intro={l10n.getString('wishes-position-intro')}
      readError={readError}
      onReadAgain={onReadAgain}
      pending={change.isPending}
      hasUnsent={() => coordinates.trim() !== saved}
      onCancelRemoval={removing ? stopRemoving : undefined}
      closeButton={closeButton}
      onStay={() => {
        returnTo({ element: field.current });
      }}
      onClose={onClose}
    >
      <MapView
        markers={point === undefined ? [] : [{ id: wish.wishId, point, pin: <WishPin kind={wish.kind} /> }]}
        start={start}
        goTo={goTo}
        // What is given while a position is being saved would be lost.
        onPoint={
          change.isPending
            ? undefined
            : (clicked) => {
                setDraft({ coordinates: formatPoint(clicked), point: clicked });
              }
        }
      />
      {/* noValidate: the server reads the coordinates and says why it refuses them, in the user's language. */}
      <form noValidate className={styles.form} aria-label={l10n.getString('wishes-position')} onSubmit={save}>
        <Field
          label={l10n.getString('wishes-position-coordinates')}
          hint={l10n.getString('wishes-position-coordinates-hint')}
        >
          <Input
            ref={field}
            value={coordinates}
            readOnly={change.isPending}
            onChange={(_, data) => {
              setDraft({ coordinates: data.value });
            }}
          />
        </Field>
        <FailureBar error={change.error} />
        <div className={styles.row}>
          <Button appearance="primary" type="submit" disabledFocusable={change.isPending}>
            {l10n.getString('trips-save')}
          </Button>
          {wish.position !== undefined && !removing && (
            <Button
              disabledFocusable={change.isPending}
              onClick={() => {
                change.reset();
                setRemoving(true);
              }}
            >
              {l10n.getString('wishes-position-remove')}
            </Button>
          )}
        </div>
      </form>
      {removing && (
        <ItemRemovalConfirmation
          warning={l10n.getString('wishes-position-remove-warning')}
          confirmLabel={l10n.getString('wishes-position-remove-confirm')}
          pending={change.isPending}
          onConfirm={() => {
            if (!change.isPending) {
              change.mutate(
                { wishId: wish.wishId, coordinates: undefined },
                {
                  onSuccess: () => {
                    setDraft(undefined);
                    stopRemoving();
                  },
                },
              );
            }
          }}
          onCancel={stopRemoving}
        />
      )}
      {wish.position !== undefined && <GoogleMapsLink point={wish.position} />}
    </WishItemsDialog>
  );
}
