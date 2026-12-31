// For what is written on the image behind the page, without a background of its own: everything there takes the color of the
// main text, the only one whose contrast is checked against the image (backdropPalette.ts).
import { makeStyles, tokens } from '@fluentui/react-components';
import { useContext } from 'react';

import { ShownBackdropContext } from './ambienceContext';

const useStyles = makeStyles({
  onBackdrop: {
    '--colorNeutralForeground2': tokens.colorNeutralForeground1,
    '--colorNeutralForeground2Hover': tokens.colorNeutralForeground1,
    '--colorNeutralForeground2Pressed': tokens.colorNeutralForeground1,
    '--colorNeutralForeground3': tokens.colorNeutralForeground1,
    '--colorNeutralStrokeAccessible': tokens.colorNeutralForeground1,
    '--colorBrandForeground1': tokens.colorNeutralForeground1,
    '--colorBrandStroke1': tokens.colorNeutralForeground1,
    '--colorCompoundBrandStroke': tokens.colorNeutralForeground1,
    '--colorCompoundBrandStrokeHover': tokens.colorNeutralForeground1,
    '--colorCompoundBrandStrokePressed': tokens.colorNeutralForeground1,
  },
});

/** The class of a part of the page written on the image; undefined on a plain page, which keeps the colors of Voyager. */
export function useOnBackdropClass(): string | undefined {
  const styles = useStyles();
  return useContext(ShownBackdropContext) === undefined ? undefined : styles.onBackdrop;
}
