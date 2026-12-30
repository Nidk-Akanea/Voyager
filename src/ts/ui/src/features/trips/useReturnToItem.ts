// Where the focus goes in a dialog that lists what the members wrote or added (questions, links, images, attached
// files) once what had it is gone, such as a form that was sent.
import { useEffect, useRef, useState } from 'react';

/** What gets the focus back: what had it before, or an item of the list. */
interface FocusTarget {
  readonly itemId?: string;
  readonly element?: Element | null;
}

/**
 * Keeps the focus in the dialog: without it, the Escape key would do nothing. When the target is gone too, the first
 * item gets the focus, or else the "Close" button. Does nothing when the member is already elsewhere.
 * @param items The items as they are now: the board read again may take away the one that just got the focus.
 * @returns What to attach to the list, whose items carry `data-item-id`, and to the button; and what gives the focus.
 */
export function useReturnToItem(items: readonly unknown[]) {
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
    const shown = [...(list.current?.children ?? [])] as HTMLElement[];
    const item = shown.find(({ dataset }) => dataset.itemId === target.itemId) ?? shown[0];
    (item ?? closeButton.current)?.focus();
  }, [target, items]);
  return { list, closeButton, returnTo: setTarget };
}
