// The member who gave an opinion, as the user reads it.
import { useLocalization } from '@fluent/react';

import type { WishOpinion } from '@voyager/grpc-client';

/** Gives the name of a member: « Vous » for the user. */
export function useMemberName(): (opinion: WishOpinion) => string {
  const { l10n } = useLocalization();
  return (opinion) => {
    if (opinion.givenByMe) {
      return l10n.getString('wishes-opinion-me');
    }
    // No name: the server does not know the account.
    return opinion.memberName === '' ? l10n.getString('wishes-opinion-unknown-member') : opinion.memberName;
  };
}
