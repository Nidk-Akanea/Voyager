import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { afterEach, describe, expect, it } from 'vitest';

import { dayOf, momentOf } from './instants';

const ORIGINAL_ZONE = process.env.TZ;

afterEach(() => {
  if (ORIGINAL_ZONE === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = ORIGINAL_ZONE;
  }
});

describe('instants', () => {
  it('are shown in the time zone of the computer, even when it changes', () => {
    const instant = timestampFromDate(new Date('2026-12-21T18:30:00Z'));

    process.env.TZ = 'Europe/Paris';
    expect(momentOf('fr', instant)).toBe('21 décembre 2026 à 19:30');
    process.env.TZ = 'Asia/Tokyo';
    expect(momentOf('fr', instant)).toBe('22 décembre 2026 à 03:30');
    expect(dayOf('en', instant)).toBe('December 22, 2026');
  });

  it('say so when the server gives none', () => {
    expect(dayOf('fr', undefined)).toBe('—');
  });
});
