// Where the focus goes in the dialog of the questions once what had it is gone, such as a form that was sent.
import { useEffect, useRef, useState } from 'react';

import type { WishQuestion } from '@voyager/grpc-client';

/** What gets the focus back: what had it before, or a question. */
interface FocusTarget {
  readonly questionId?: string;
  readonly element?: Element | null;
}

/**
 * Keeps the focus in the dialog: without it, the Escape key would do nothing. When the target is gone too, the first
 * question gets the focus, or else the "Close" button. Does nothing when the member is already elsewhere.
 * @param questions The questions as they are now: the board read again may take away the one that just got the focus.
 * @returns What to attach to the list, whose items carry `data-question-id`, and to the button; and what gives the focus.
 */
export function useReturnToQuestion(questions: readonly WishQuestion[]) {
  const list = useRef<HTMLUListElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  // An object, so that the same target counts twice.
  const [target, setTarget] = useState<FocusTarget>();
  // Once the dialog is drawn: only then is the focus lost.
  useEffect(() => {
    if (target === undefined || document.activeElement !== document.body) {
      return;
    }
    if (target.element instanceof HTMLElement && target.element.isConnected) {
      target.element.focus();
      return;
    }
    const items = [...(list.current?.children ?? [])] as HTMLElement[];
    const item = items.find(({ dataset }) => dataset.questionId === target.questionId) ?? items[0];
    (item ?? closeButton.current)?.focus();
  }, [target, questions]);
  return { list, closeButton, returnTo: setTarget };
}
