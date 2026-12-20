import { create } from '@bufbuild/protobuf';
import { describe, expect, it } from 'vitest';

import { CalendarDateSchema } from '@voyager/grpc-client';

import { formatCalendarDate, fromInputValue, toInputValue } from './calendarDate';

describe('calendar dates', () => {
  it('reads a date field, and writes it back', () => {
    const date = fromInputValue('1990-03-15');

    expect(date).toMatchObject({ year: 1990, month: 3, day: 15 });
    expect(toInputValue(date)).toBe('1990-03-15');
  });

  it('reads no date from an empty field', () => {
    expect(fromInputValue('')).toBeUndefined();
    expect(toInputValue(undefined)).toBe('');
  });

  it('shows the same day whatever the time zone', () => {
    const date = create(CalendarDateSchema, { year: 2027, month: 1, day: 1 });

    expect(formatCalendarDate(date, 'fr')).toBe('1 janvier 2027');
    expect(formatCalendarDate(date, 'en')).toBe('January 1, 2027');
  });
});
