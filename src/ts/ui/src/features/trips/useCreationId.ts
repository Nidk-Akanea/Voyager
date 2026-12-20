// The identifier of what a form creates (ADR-0018, decision 2): the same each time the user sends the form again, so
// that a creation whose answer was lost creates nothing more; a new one once it is created.
import { useCallback, useState } from 'react';

import { isIdAlreadyUsed } from './failures';
import { newId } from './newId';

export function useCreationId() {
  const [id, setId] = useState(newId);
  const renew = useCallback(() => {
    setId(newId());
  }, []);
  /**
   * After a failure: the identifier is taken by a first sending that was done after all, with what the form held then
   * (its answer was lost). It now shows in the list, and sending the form again creates something new.
   */
  const renewIfTaken = useCallback(
    (error: unknown) => {
      if (isIdAlreadyUsed(error)) {
        renew();
      }
    },
    [renew],
  );
  return { id, renew, renewIfTaken };
}
