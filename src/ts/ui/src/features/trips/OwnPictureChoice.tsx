// Where the user chooses an image of their own for a trip they are creating, among those of the collection: a place to fill,
// then their image, which they can change (spec docs/specs/projet-accueil.md, "Nouveau voyage", rules 1 and 5).
import { Button, Caption1, makeStyles, Spinner, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef } from 'react';

import { PictureIcon } from '../../components/icons';
import { BackdropChoice, type BackdropChoiceProps } from './BackdropChoice';
import { SHOWN_IMAGE_TYPES } from './prepareImage';

const useStyles = makeStyles({
  own: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
  },
  // As large as the images beside it, with their margin (see BackdropChoice).
  toFill: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    width: '100%',
    gap: tokens.spacingVerticalXXS,
    padding: tokens.spacingHorizontalXXS,
    border: `${tokens.strokeWidthThick} solid transparent`,
    alignItems: 'stretch',
    textAlign: 'start',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontWeight: tokens.fontWeightRegular,
    ':hover': { backgroundColor: 'transparent', color: 'inherit' },
    ':hover:active': { backgroundColor: 'transparent', color: 'inherit' },
  },
  frame: {
    boxSizing: 'border-box',
    display: 'grid',
    placeItems: 'center',
    width: '100%',
    aspectRatio: '8 / 5',
    border: `${tokens.strokeWidthThick} dashed ${tokens.colorNeutralStrokeAccessible}`,
    borderRadius: tokens.borderRadiusSmall,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeHero700,
  },
});

export interface OwnPictureChoiceProps extends Omit<BackdropChoiceProps, 'name'> {
  /** The image is being reduced. */
  readonly isPreparing: boolean;
  readonly isDisabled: boolean;
  readonly onPick: (file: File) => void;
}

export function OwnPictureChoice({ isPreparing, isDisabled, onPick, ...choice }: OwnPictureChoiceProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const files = useRef<HTMLInputElement>(null);
  const hasPicture = choice.thumbnailUrl !== undefined;
  const pickLabelId = hasPicture ? 'trips-new-picture-change' : 'trips-new-picture-choose';
  return (
    <div className={styles.own}>
      {hasPicture && <BackdropChoice name={l10n.getString('trips-new-picture')} {...choice} />}
      {/* The same button before and after, so that the keyboard keeps its place. */}
      <Button
        className={hasPicture ? undefined : styles.toFill}
        appearance={hasPicture ? 'secondary' : 'transparent'}
        size={hasPicture ? 'small' : 'medium'}
        disabledFocusable={isPreparing || isDisabled}
        onClick={() => files.current?.click()}
      >
        {!hasPicture && (
          <span className={styles.frame}>{isPreparing ? <Spinner size="tiny" /> : <PictureIcon aria-hidden />}</span>
        )}
        <Caption1>{l10n.getString(isPreparing ? 'trips-new-picture-preparing' : pickLabelId)}</Caption1>
      </Button>
      <input
        ref={files}
        type="file"
        hidden
        aria-label={l10n.getString('trips-new-picture')}
        accept={SHOWN_IMAGE_TYPES}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file !== undefined) {
            onPick(file);
          }
          // So that the same file can be chosen again.
          event.target.value = '';
        }}
      />
    </div>
  );
}
