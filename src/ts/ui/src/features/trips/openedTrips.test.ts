import { create } from '@bufbuild/protobuf';
import { describe, expect, it } from 'vitest';

import { TripSchema } from '@voyager/grpc-client';

import { inOrderOfOpening } from './openedTrips';

const trips = ['oldest', 'older', 'newer', 'newest'].map((tripId) => create(TripSchema, { tripId }));
const ordered = (opened: readonly string[]) => inOrderOfOpening(trips, opened).map((trip) => trip.tripId);

describe('inOrderOfOpening', () => {
  it('puts the trips never opened first, then the last one opened', () => {
    expect(ordered(['older', 'newest'])).toEqual(['newer', 'oldest', 'older', 'newest']);
  });

  it('starts with the newest when none was opened', () => {
    expect(ordered([])).toEqual(['newest', 'newer', 'older', 'oldest']);
  });

  it('knows nothing of a trip that is gone', () => {
    expect(ordered(['gone', 'newest', 'newer', 'older', 'oldest'])).toEqual(['newest', 'newer', 'older', 'oldest']);
  });
});
