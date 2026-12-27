// Who wrote a question or an answer, when, and whether they changed it since, as the user reads it.
import type { Timestamp } from '@bufbuild/protobuf/wkt';
import { useLocalization } from '@fluent/react';

import { useAppContext } from '../../app/appContext';
import { momentOf } from './instants';
import { useMemberName, type NamedMember } from './useMemberName';

/** A text of a member, without the text itself. */
export interface Writing extends NamedMember {
  readonly writtenAt: Timestamp | undefined;
  readonly isEdited: boolean;
}

/** Such as « Member B, le 20 décembre 2026 à 14:05 (modifiée) », in the time zone of the user. */
export function useWrittenBy(): (writing: Writing) => string {
  const { l10n } = useLocalization();
  const { locale } = useAppContext();
  const authorName = useMemberName('wishes-written-by-former-member');
  return ({ writtenAt, isEdited, ...author }) =>
    l10n.getString(isEdited ? 'wishes-written-by-edited' : 'wishes-written-by', {
      author: authorName(author),
      date: momentOf(locale, writtenAt),
    });
}
