// How many members of the group agree with a wish, as the server counts them (spec of the draft, "L'accord du groupe").
import { useLocalization } from '@fluent/react';

import type { WishAgreement } from '@voyager/grpc-client';

/** Gives the text of a message with `$agreeing`, `$members` and `$threshold`. */
export function useAgreementText(): (agreement: WishAgreement, messageId: string) => string {
  const { l10n } = useLocalization();
  return ({ agreeingMembers, members, threshold }, messageId) =>
    l10n.getString(messageId, { agreeing: agreeingMembers, members, threshold });
}
