// Where the focus goes once something was done with a wish.
import { useIsMutating } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

/** The id of what opens the page of a wish from its card. */
export function openButtonId(wishId: string): string {
  return `wish-open-${wishId}`;
}

/** The id of what shows the rejected wishes, which the board hides. */
export const REJECTED_WISHES_ID = 'wishes-rejected';

/** The id of what the group says of a wish, on its page. */
export function groupCardId(wishId: string): string {
  return `wish-group-${wishId}`;
}

/**
 * Gives the focus back to a wish when what had it is gone (its page, a dialog, or the card itself, drawn anew in another
 * column): on its page when it is open, on its card, or else on what shows the rejected wishes when it is one of them, so
 * that the member keeps their place on a long board. Does nothing without a wish, or when the member is already elsewhere,
 * such as typing the next wish.
 *
 * Also keeps the focus on the card that has it when another member moves the wish: each card says when it has it.
 * @param board What was last read of the board: another one may have moved the card that has the focus.
 * @param isRejected Whether a wish is a rejected one, whose card may be hidden.
 */
export function useReturnToWish(
  board: unknown,
  isRejected: (wishId: string) => boolean,
): readonly [
  returnToWish: (wishId: string | undefined, options?: FocusOptions) => void,
  onCardFocusChange: (wishId: string, hasFocus: boolean) => void,
] {
  // An object, so that the same wish counts twice.
  const [target, setTarget] = useState<{ readonly wishId: string | undefined; readonly options?: FocusOptions }>();
  const elementOf = useEffectEvent(
    (wishId: string) =>
      document.getElementById(groupCardId(wishId)) ??
      document.getElementById(openButtonId(wishId)) ??
      (isRejected(wishId) ? document.getElementById(REJECTED_WISHES_ID) : null),
  );
  // Once the screen is drawn: only then is the focus lost, and the new card there.
  useEffect(() => {
    if (target?.wishId !== undefined && document.activeElement === document.body) {
      elementOf(target.wishId)?.focus(target.options);
    }
  }, [target]);

  const focusedRef = useRef<string>(undefined);
  const isMutating = useIsMutating() > 0;
  const followFocus = useEffectEvent(() => {
    const wishId = focusedRef.current;
    // What the user does says by itself where the focus goes next.
    if (wishId !== undefined && !isMutating && document.activeElement === document.body) {
      // The page does not scroll: the user may be reading elsewhere.
      elementOf(wishId)?.focus({ preventScroll: true });
    }
  });
  useEffect(() => {
    followFocus();
  }, [board]);

  return [
    (wishId, options) => {
      setTarget({ wishId, options });
    },
    (wishId, hasFocus) => {
      if (hasFocus) {
        focusedRef.current = wishId;
      } else if (focusedRef.current === wishId) {
        focusedRef.current = undefined;
      }
    },
  ];
}
