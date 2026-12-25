// Where the focus goes once something was done with a wish.
import { useEffect, useState } from 'react';

import { changeButtonId } from './WishRow';

/**
 * Gives the focus to the "Change" button of a wish when what had it is gone (the form, the dialog, or the row itself,
 * drawn anew in another list): the member keeps their place in a long list. Does nothing without a wish, or when the
 * member is already elsewhere, such as typing the next wish.
 */
export function useReturnToWish(): (wishId: string | undefined) => void {
  // An object, so that the same wish counts twice.
  const [target, setTarget] = useState<{ readonly wishId: string | undefined }>();
  // Once the screen is drawn: only then is the focus lost, and the new row there.
  useEffect(() => {
    if (target?.wishId !== undefined && document.activeElement === document.body) {
      document.getElementById(changeButtonId(target.wishId))?.focus();
    }
  }, [target]);
  return (wishId) => {
    setTarget({ wishId });
  };
}
