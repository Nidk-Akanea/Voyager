// How many members of the group agree with a wish, as the server counts them (spec of the draft, "L'accord du groupe").
import { useLocalization } from '@fluent/react';

import type { WishAgreement } from '@voyager/grpc-client';

export interface WishAgreementTextProps {
  readonly agreement: WishAgreement;
  /** The message that says it, with `$agreeing`, `$members` and `$threshold`. */
  readonly messageId: string;
}

export function WishAgreementText({ agreement, messageId }: WishAgreementTextProps) {
  const { l10n } = useLocalization();
  return l10n.getString(messageId, {
    agreeing: agreement.agreeingMembers,
    members: agreement.members,
    threshold: agreement.threshold,
  });
}
