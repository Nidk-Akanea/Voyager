import { describe, expect, it } from 'vitest';

import { formatPoint } from './mapPoint';

describe('formatPoint', () => {
  it.each([
    [47.5622, -2.8371, '47.5622, -2.8371'],
    [47.12345678, -2.98765432, '47.123457, -2.987654'],
    [0, 0, '0, 0'],
    // Never as 1e-7, which the server would not read.
    [0.0000001, -0.0000001, '0, 0'],
    [0.000001, 180, '0.000001, 180'],
    [-90, -180, '-90, -180'],
  ])('writes %f and %f with six decimals at most', (latitude, longitude, expected) => {
    expect(formatPoint({ latitude, longitude })).toBe(expected);
  });
});
