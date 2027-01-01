// One of the images that can go behind a trip: its thumbnail and its name, which choose it.
import { Caption1, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import type { ReactNode } from 'react';

const useStyles = makeStyles({
  gallery: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: tokens.spacingHorizontalS,
  },
  choice: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
    padding: tokens.spacingHorizontalXXS,
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    // Always there, so that nothing moves when the choice changes.
    border: `${tokens.strokeWidthThick} solid transparent`,
    // Windows' high contrast would draw it, and every image would look chosen.
    '@media (forced-colors: active)': { border: `${tokens.strokeWidthThick} solid Canvas` },
    ':focus-within': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
  },
  chosen: {
    border: `${tokens.strokeWidthThick} solid ${tokens.colorCompoundBrandStroke}`,
    '@media (forced-colors: active)': { border: `${tokens.strokeWidthThick} solid Highlight` },
  },
  // The browser still gives it the keyboard and tells it to screen readers.
  radio: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    opacity: 0,
    cursor: 'pointer',
  },
  thumbnail: {
    width: '100%',
    aspectRatio: '8 / 5',
    objectFit: 'cover',
    borderRadius: tokens.borderRadiusSmall,
  },
});

export function BackdropGallery({ children }: { readonly children: ReactNode }) {
  return <div className={useStyles().gallery}>{children}</div>;
}

export interface BackdropChoiceProps {
  readonly name: string;
  /** Undefined while it is read, or when it could not be. */
  readonly thumbnailUrl: string | undefined;
  /** The same for all the images of the form. */
  readonly radioName: string;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
}

export function BackdropChoice({ name, thumbnailUrl, radioName, isChosen, onChoose }: BackdropChoiceProps) {
  const styles = useStyles();
  return (
    <label className={mergeClasses(styles.choice, isChosen && styles.chosen)}>
      {thumbnailUrl === undefined ? (
        <div className={styles.thumbnail} />
      ) : (
        <img className={styles.thumbnail} src={thumbnailUrl} alt="" />
      )}
      <Caption1>{name}</Caption1>
      <input className={styles.radio} type="radio" name={radioName} checked={isChosen} onChange={onChoose} />
    </label>
  );
}
