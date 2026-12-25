// Where the focus goes once something was done with a wish.
import { useEffect, useState } from 'react';

import { changeButtonId } from './WishCard';

/**
 * Gives the focus to the "Change" button of a wish when what had it is gone (the form, the dialog, or the card itself,
 * drawn anew in another column): the member keeps their place on a long board. Does nothing without a wish, or when the
 * member is already elsewhere, such as typing the next wish.
 */
export function useReturnToWish(): (wishId: string | undefined, options?: FocusOptions) => void {
  // An object, so that the same wish counts twice.
  const [target, setTarget] = useState<{ readonly wishId: string | undefined; readonly options?: FocusOptions }>();
  // Once the screen is drawn: only then is the focus lost, and the new card there.
  useEffect(() => {
    if (target?.wishId !== undefined && document.activeElement === document.body) {
      document.getElementById(changeButtonId(target.wishId))?.focus(target.options);
    }
  }, [target]);
  return (wishId, options) => {
    setTarget({ wishId, options });
  };
}
