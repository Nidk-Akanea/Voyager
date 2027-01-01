// The wishes of a trip as its page shows them, for the tests that need nothing around them.
import { useRef } from 'react';

import { TripWishes } from '../TripWishes';
import type { LeaveWishPage } from '../WishPage';

export function WishesTab({ tripId }: { readonly tripId: string }) {
  const leaveRequestRef = useRef<LeaveWishPage>(undefined);
  return <TripWishes tripId={tripId} isShown leaveRequestRef={leaveRequestRef} />;
}
