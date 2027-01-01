// "On part où ?": a name and an image make a trip (spec docs/specs/projet-accueil.md, "Nouveau voyage"). The user is
// its creator and its first traveler (spec of the trip and its travelers, the trip, rule 4). The window shows the chosen
// image at once. One of the user's own is sent once the trip exists: if that fails, the trip is there without it, and the
// page only offers to send the image again or to go on.
import {
  Button,
  Caption1,
  Display,
  Input,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Spinner,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useId, useState, type SyntheticEvent } from 'react';

import { Backdrop, type Trip } from '@voyager/grpc-client';

import { useWindowAmbience } from '../../app/ambience/ambienceContext';
import { BACKDROP_COLLECTION, collectionImage } from '../../app/ambience/backdropCollection';
import { HOME_PRESENCE } from '../../app/ambience/homeAmbience';
import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { BackIcon } from '../../components/icons';
import { useCreateTrip } from './api';
import { BackdropChoice } from './BackdropChoice';
import { canRetry } from './failures';
import { FailureBar } from './FailureBar';
import { OwnPictureChoice } from './OwnPictureChoice';
import { useTripsStyles } from './styles';
import { useSetFirstPicture } from './tripPicturesApi';
import { useCreationId } from './useCreationId';
import { useOwnPicture } from './useOwnPicture';

const FIELD_HEIGHT = '64px';

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXL,
    width: '100%',
    maxWidth: '1000px',
    marginInline: 'auto',
    paddingBlock: tokens.spacingVerticalXXXL,
  },
  title: {
    textAlign: 'center',
  },
  name: {
    width: '100%',
    maxWidth: '640px',
    height: FIELD_HEIGHT,
    marginInline: 'auto',
    paddingInline: tokens.spacingHorizontalXL,
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: tokens.shadow8,
    fontSize: tokens.fontSizeBase500,
    // The line Fluent UI draws under a field does not follow so round an end.
    '::after': { display: 'none' },
    ':focus-within': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
  },
  ambiences: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
    gap: tokens.spacingHorizontalS,
  },
});

export interface NewTripPageProps {
  readonly groupId: string;
  /** False behind another tab. */
  readonly isShown: boolean;
  /** Whether the user asked for the page, and can type the name at once. */
  readonly focusesName: boolean;
  readonly onCreated: (trip: Trip) => void;
  /** Undefined when there is nothing to go back to: the group has no trip yet. */
  readonly onBack: (() => void) | undefined;
}

export function NewTripPage({ groupId, isShown, focusesName, onCreated, onBack }: NewTripPageProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const create = useCreateTrip();
  const tripId = useCreationId();
  const radioName = useId();
  const [name, setName] = useState('');
  const [backdrop, setBackdrop] = useState(Backdrop.SEA);
  const [isOwnChosen, setIsOwnChosen] = useState(false);
  const own = useOwnPicture(() => {
    setIsOwnChosen(true);
  });
  const chosenPicture = isOwnChosen ? own.picture : undefined;
  const setPicture = useSetFirstPicture();
  // Once the trip exists, only its image is still on its way: nothing else changes here.
  const [created, setCreated] = useState<Trip>();
  const isBusy = create.isPending || created !== undefined;
  const [hasPictureFailed, setHasPictureFailed] = useState(false);
  const image = chosenPicture?.image ?? collectionImage(backdrop);
  useWindowAmbience(isShown ? { image, presence: HOME_PRESENCE } : undefined);

  const sendPicture = (trip: Trip) => {
    if (chosenPicture !== undefined) {
      setPicture.mutate(
        { trip, picture: chosenPicture },
        {
          onSuccess: onCreated,
          onError: () => {
            setHasPictureFailed(true);
          },
        },
      );
    }
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (isBusy || own.isPreparing) {
      return;
    }
    create.mutate(
      // Under the user's own image, the one that replaces it if it is removed.
      { id: tripId.id, value: { groupId, name, backdrop: chosenPicture === undefined ? backdrop : Backdrop.SEA } },
      {
        onSuccess: ({ trip }) => {
          if (trip === undefined) {
            return;
          }
          if (chosenPicture === undefined) {
            onCreated(trip);
          } else {
            setCreated(trip);
            sendPicture(trip);
          }
        },
        onError: tripId.renewIfTaken,
      },
    );
  };

  return (
    <main className={mergeClasses(shared.page, shared.widePage)}>
      {onBack !== undefined && (
        <div>
          {/* Not while something is sent: leaving would lose the image, or what the server answers. */}
          <Button
            icon={<BackIcon />}
            shape="circular"
            disabledFocusable={create.isPending || setPicture.isPending}
            onClick={onBack}
          >
            {l10n.getString('trips-back')}
          </Button>
        </div>
      )}
      <form className={styles.form} onSubmit={submit}>
        <Display as="h1" className={mergeClasses(styles.title, onBackdrop)}>
          {l10n.getString('trips-new-title')}
        </Display>
        <Input
          className={styles.name}
          input={{ autoFocus: focusesName }}
          appearance="filled-lighter"
          aria-label={l10n.getString('trips-trip-name')}
          placeholder={l10n.getString('trips-new-name-hint')}
          value={name}
          readOnly={isBusy}
          onChange={(_, data) => {
            setName(data.value);
          }}
          contentAfter={
            <Button
              appearance="primary"
              shape="circular"
              size="large"
              type="submit"
              disabledFocusable={isBusy || own.isPreparing}
            >
              {l10n.getString('trips-new-create')}
            </Button>
          }
        />
        <FailureBar error={create.error} />
        {setPicture.isPending && <Spinner className={onBackdrop} label={l10n.getString('trips-new-picture-sending')} />}
        {created !== undefined && hasPictureFailed && (
          <>
            <MessageBar intent="warning" layout="multiline">
              <MessageBarBody>{l10n.getString('trips-new-picture-not-sent')}</MessageBarBody>
              <MessageBarActions>
                {(setPicture.isPending || canRetry(setPicture.error)) && (
                  <Button
                    disabledFocusable={setPicture.isPending}
                    onClick={() => {
                      sendPicture(created);
                    }}
                  >
                    {l10n.getString('app-retry')}
                  </Button>
                )}
                <Button
                  disabledFocusable={setPicture.isPending}
                  onClick={() => {
                    onCreated(created);
                  }}
                >
                  {l10n.getString('trips-new-open-without-picture')}
                </Button>
              </MessageBarActions>
            </MessageBar>
            <FailureBar error={setPicture.error} />
          </>
        )}
        <div
          className={mergeClasses(styles.ambiences, onBackdrop)}
          role="radiogroup"
          aria-label={l10n.getString('trips-ambience')}
        >
          {BACKDROP_COLLECTION.map((choice) => (
            <BackdropChoice
              key={choice.id}
              name={l10n.getString(choice.id)}
              thumbnailUrl={choice.thumbnailUrl}
              radioName={radioName}
              isChosen={chosenPicture === undefined && choice.backdrop === backdrop}
              onChoose={() => {
                if (!isBusy) {
                  own.giveUp();
                  setIsOwnChosen(false);
                  setBackdrop(choice.backdrop);
                }
              }}
            />
          ))}
          <OwnPictureChoice
            thumbnailUrl={own.picture?.thumbnailUrl}
            radioName={radioName}
            isChosen={chosenPicture !== undefined}
            isPreparing={own.isPreparing}
            isDisabled={isBusy}
            onChoose={() => {
              if (!isBusy) {
                setIsOwnChosen(true);
              }
            }}
            onPick={own.pick}
          />
        </div>
        {chosenPicture !== undefined && (
          <Caption1 className={onBackdrop}>{l10n.getString('trips-new-picture-hint')}</Caption1>
        )}
        <FailureBar error={own.error} />
      </form>
    </main>
  );
}
