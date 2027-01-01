// The type of the wish being noted, before its text, on its color; it opens the list of the types.
import { Button, buttonClassNames, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { ComponentProps } from 'react';

import { ChooseIcon } from '../../components/icons';
import { useKindColors } from './useKindColors';
import { WISH_KIND_LOOKS, type ChosenKind } from './wishKindLooks';

const useStyles = makeStyles({
  button: {
    minWidth: 'auto',
    gap: tokens.spacingHorizontalXS,
    whiteSpace: 'nowrap',
    ':hover': { textDecorationLine: 'underline', [`& .${buttonClassNames.icon}`]: { color: 'inherit' } },
  },
});

/** The rest comes from the menu it opens. */
export type ChosenKindButtonProps = ComponentProps<typeof Button> & { readonly kind: ChosenKind };

export function ChosenKindButton({ kind, ...props }: ChosenKindButtonProps) {
  const styles = useStyles();
  const colors = useKindColors(kind);
  const { l10n } = useLocalization();
  const { Icon, oneOfItMessageId } = WISH_KIND_LOOKS[kind];
  return (
    <Button
      {...props}
      className={mergeClasses(styles.button, colors)}
      appearance="transparent"
      shape="circular"
      size="large"
      icon={<Icon />}
    >
      {l10n.getString(oneOfItMessageId)}
      <ChooseIcon aria-hidden />
    </Button>
  );
}
