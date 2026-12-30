// What the forms of a panel tell it, however deep they are, so that closing it loses nothing in silence: what is typed and
// not sent, and what is being sent, whose failure would be hidden.
import { createContext, useContext, useEffect, useId } from 'react';

export interface TripPanelWork {
  readonly unsent: boolean;
  readonly pending: boolean;
}

/** Undefined for a form that is gone. */
export type ReportTripPanelWork = (formId: string, work: TripPanelWork | undefined) => void;

/** Does nothing outside a panel, where nothing closes the form. */
export const TripPanelContext = createContext<ReportTripPanelWork>(() => undefined);

export function useTripPanelWork({ unsent, pending }: TripPanelWork): void {
  const report = useContext(TripPanelContext);
  const formId = useId();
  useEffect(() => {
    report(formId, { unsent, pending });
    return () => {
      report(formId, undefined);
    };
  }, [report, formId, unsent, pending]);
}
