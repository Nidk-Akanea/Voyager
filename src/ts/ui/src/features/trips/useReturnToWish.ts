// Where the focus goes once something was done with a wish.
import { useEffect, useState } from 'react';

/** The id of what opens the page of a wish from its card. */
export function openButtonId(wishId: string): string {
  return `wish-open-${wishId}`;
}

/** The id of what the group says of a wish, on its page. */
export function groupCardId(wishId: string): string {
  return `wish-group-${wishId}`;
}

/**
 * Gives the focus back to a wish when what had it is gone (its page, a dialog, or the card itself, drawn anew in another
 * column): on its page when it is open, or else on its card, so that the member keeps their place on a long board. Does
 * nothing without a wish, or when the member is already elsewhere, such as typing the next wish.
 */
export function useReturnToWish(): (wishId: string | undefined, options?: FocusOptions) => void {
  // An object, so that the same wish counts twice.
  const [target, setTarget] = useState<{ readonly wishId: string | undefined; readonly options?: FocusOptions }>();
  // Once the screen is drawn: only then is the focus lost, and the new card there.
  useEffect(() => {
    if (target?.wishId !== undefined && document.activeElement === document.body) {
      const { wishId, options } = target;
      (document.getElementById(groupCardId(wishId)) ?? document.getElementById(openButtonId(wishId)))?.focus(options);
    }
  }, [target]);
  return (wishId, options) => {
    setTarget({ wishId, options });
  };
}
