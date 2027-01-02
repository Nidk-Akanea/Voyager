// The icon of the type of any wish, one to classify too, in the color and the size of what holds it. Hidden from screen
// readers: the name of the wish gives its type.
import type { WishKind } from '@voyager/grpc-client';

import { UnclassifiedIcon } from '../../components/icons';
import { isChosenKind, WISH_KIND_LOOKS } from './wishKindLooks';

export interface WishKindSignProps {
  readonly kind: WishKind;
  readonly className?: string;
}

export function WishKindSign({ kind, className }: WishKindSignProps) {
  const Icon = isChosenKind(kind) ? WISH_KIND_LOOKS[kind].Icon : UnclassifiedIcon;
  return <Icon aria-hidden className={className} />;
}
