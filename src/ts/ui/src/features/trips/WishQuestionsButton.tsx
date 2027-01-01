// Opens the questions of a wish, and says how many there are. Nothing when it has none and none can be asked.
import { Button, type ButtonProps } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish } from '@voyager/grpc-client';

import { canHaveQuestions } from './wishStanding';

export interface WishQuestionsButtonProps {
  readonly wish: Wish;
  readonly size?: ButtonProps['size'];
  readonly disabled?: boolean;
  readonly onClick: () => void;
}

export function WishQuestionsButton({ wish, size, disabled = false, onClick }: WishQuestionsButtonProps) {
  const { l10n } = useLocalization();
  const count = wish.questions.length;
  if (count === 0 && !canHaveQuestions(wish)) {
    return null;
  }
  return (
    <Button size={size} disabledFocusable={disabled} onClick={onClick}>
      {l10n.getString(count === 0 ? 'wishes-questions-none-yet' : 'wishes-questions-count', { count })}
    </Button>
  );
}
