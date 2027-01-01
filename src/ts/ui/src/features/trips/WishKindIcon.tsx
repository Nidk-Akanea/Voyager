// The icon of a type of wish, white on its color. Hidden from screen readers: what holds it names the type.
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';

import { useKindColors } from './useKindColors';
import { WISH_KIND_LOOKS, type ChosenKind } from './wishKindLooks';

const useStyles = makeStyles({
  icon: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '36px',
    height: '36px',
    borderRadius: tokens.borderRadiusCircular,
    fontSize: tokens.fontSizeBase500,
  },
});

export function WishKindIcon({ kind }: { readonly kind: ChosenKind }) {
  const styles = useStyles();
  const colors = useKindColors(kind);
  const { Icon } = WISH_KIND_LOOKS[kind];
  return (
    <span className={mergeClasses(styles.icon, colors)} aria-hidden>
      <Icon />
    </span>
  );
}
