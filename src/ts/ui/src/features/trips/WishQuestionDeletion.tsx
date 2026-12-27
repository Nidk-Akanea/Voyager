// Asks before a member deletes their question or their answer, which is final (spec of the draft, "Les questions",
// rule 7).
import { Body1, Button } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef } from 'react';

import { useTripsStyles } from './styles';
import type { DeletionDraft, QuestionDraftChange } from './wishQuestionsApi';

export interface WishQuestionDeletionProps {
  readonly draft: DeletionDraft;
  readonly pending: boolean;
  readonly onDelete: (change: QuestionDraftChange) => void;
  readonly onCancel: () => void;
}

export function WishQuestionDeletion({ draft, pending, onDelete, onCancel }: WishQuestionDeletionProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancel.current?.focus();
  }, []);

  const { questionId } = draft.question;
  return (
    <div>
      <Body1 as="p">
        {l10n.getString(draft.kind === 'delete' ? 'wishes-question-delete-warning' : 'wishes-answer-delete-warning')}
      </Body1>
      <div className={styles.row}>
        <Button
          size="small"
          disabledFocusable={pending}
          onClick={() => {
            onDelete(
              draft.kind === 'delete'
                ? { kind: 'delete', questionId }
                : { kind: 'delete-answer', questionId, answerId: draft.answer.answerId },
            );
          }}
        >
          {l10n.getString('trips-delete')}
        </Button>
        <Button ref={cancel} size="small" disabledFocusable={pending} onClick={onCancel}>
          {l10n.getString('trips-cancel')}
        </Button>
      </div>
    </div>
  );
}
