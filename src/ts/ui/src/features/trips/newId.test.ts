import { describe, expect, it } from 'vitest';

import { newId } from './newId';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
  it('makes a UUID v7, written with hyphens', () => {
    expect(newId()).toMatch(UUID_V7);
  });

  it('starts with the time, so that later identifiers sort after', () => {
    expect(newId(Date.UTC(2027, 0, 1)) < newId(Date.UTC(2027, 0, 2))).toBe(true);
    expect(newId(0x0190a0a0b0c0).startsWith('0190a0a0-b0c0-7')).toBe(true);
  });

  it('never makes the same identifier twice', () => {
    expect(newId(0)).not.toBe(newId(0));
  });
});
