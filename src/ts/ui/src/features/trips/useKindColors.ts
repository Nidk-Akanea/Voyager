// The colors of a type of wish, as a class: its background, and what is written on it.
import { makeStyles } from '@fluentui/react-components';

import { WishKind } from '@voyager/grpc-client';

import { WISH_KIND_LOOKS, type ChosenKind } from './wishKindLooks';

function colorsOf(kind: ChosenKind) {
  const { color, darkThemeColor } = WISH_KIND_LOOKS[kind];
  const light = { backgroundColor: color, color: '#ffffff' };
  const dark = { backgroundColor: darkThemeColor, color: '#000000' };
  return {
    ...light,
    // A button of Fluent UI keeps them too, whatever is done with it.
    ':hover': light,
    ':hover:active,:active:focus-visible': light,
    // The theme of the app is the one the system asks for.
    '@media (prefers-color-scheme: dark)': {
      ...dark,
      ':hover': dark,
      ':hover:active,:active:focus-visible': dark,
    },
  };
}

// Fluent UI computes the styles of a screen once: a class for each type, rather than styles computed for each wish.
const useStyles = makeStyles({
  [WishKind.DESTINATION]: colorsOf(WishKind.DESTINATION),
  [WishKind.ACTIVITY]: colorsOf(WishKind.ACTIVITY),
  [WishKind.TIME]: colorsOf(WishKind.TIME),
  [WishKind.LODGING]: colorsOf(WishKind.LODGING),
  [WishKind.TRANSPORT]: colorsOf(WishKind.TRANSPORT),
  [WishKind.THEME]: colorsOf(WishKind.THEME),
});

export function useKindColors(kind: ChosenKind): string {
  return useStyles()[kind];
}
