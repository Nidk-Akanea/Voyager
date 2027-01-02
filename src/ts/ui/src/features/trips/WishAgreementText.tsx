// How many members of the group agree with a wish.
import type { WishAgreement } from '@voyager/grpc-client';

import { useAgreementText } from './useAgreementText';

export interface WishAgreementTextProps {
  readonly agreement: WishAgreement;
  /** The message that says it, with `$agreeing`, `$members` and `$threshold`. */
  readonly messageId: string;
}

export function WishAgreementText({ agreement, messageId }: WishAgreementTextProps) {
  return useAgreementText()(agreement, messageId);
}
