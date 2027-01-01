// Asks what to do with what is not saved before the window closes (spec docs/specs/projet-design-et-ambiance.md, "La page
// d'une envie", "Cas limites"). The desktop app holds the window back only while the page says so, and only if it answers.
import { useEffect } from 'react';

import { useAppContext } from './appContext';

/** What the desktop app offers for it. */
export interface WindowClosing {
  /** Says whether the page holds something that closing the window would lose. */
  readonly setUnsavedChanges: (hasUnsavedChanges: boolean) => void;
  /** Calls the listener when the user closes the window while it does; returns the function that stops it. */
  readonly onCloseRequest: (listener: () => void) => () => void;
  /** Closes the window: the user said what to do. */
  readonly close: () => void;
}

/**
 * Holds the window open while there is something to lose.
 * @param requestLeave Leaves at once, or once the user said what to do.
 */
export function useCloseGuard(hasUnsavedChanges: boolean, requestLeave: (leave: () => void) => void): void {
  const { windowClosing } = useAppContext();
  useEffect(() => {
    windowClosing?.setUnsavedChanges(hasUnsavedChanges);
  }, [windowClosing, hasUnsavedChanges]);
  useEffect(
    () => () => {
      windowClosing?.setUnsavedChanges(false);
    },
    [windowClosing],
  );
  useEffect(
    () =>
      windowClosing?.onCloseRequest(() => {
        requestLeave(windowClosing.close);
      }),
    [windowClosing, requestLeave],
  );
}
