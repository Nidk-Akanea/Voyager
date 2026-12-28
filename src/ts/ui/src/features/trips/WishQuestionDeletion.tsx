// Asks before a member deletes their question or their answer, which is final (spec of the draft, "Les questions",
// rule 7).
import { useLocalization } from '@fluent/react';

import { ItemRemovalConfirmation } from './ItemRemovalConfirmation';
import type { DeletionDraft, QuestionDraftChange } from './wishQuestionsApi';

export interface WishQuestionDeletionProps {
  readonly draft: DeletionDraft;
  readonly pending: boolean;
  readonly onDelete: (change: QuestionDraftChange) => void;
  readonly onCancel: () => void;
}

export function WishQuestionDeletion({ draft, pending, onDelete, onCancel }: WishQuestionDeletionProps) {
  const { l10n } = useLocalization();
  const { questionId } = draft.question;
  return (
    <ItemRemovalConfirmation
      warning={l10n.getString(
        draft.kind === 'delete' ? 'wishes-question-delete-warning' : 'wishes-answer-delete-warning',
      )}
      confirmLabel={l10n.getString('trips-delete')}
      pending={pending}
      onConfirm={() => {
        onDelete(
          draft.kind === 'delete'
            ? { kind: 'delete', questionId }
            : { kind: 'delete-answer', questionId, answerId: draft.answer.answerId },
        );
      }}
      onCancel={onCancel}
    />
  );
}
