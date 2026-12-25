import { formatDay, getCalendarDays } from './calendar';

describe('getCalendarDays', () => {
  it('starts on the weekday of the first day and ends on the last', () => {
    // 1 December 2026 is a Tuesday.
    const days = getCalendarDays('2026-12');

    expect(days.slice(0, 3)).toEqual([null, null, '2026-12-01']);
    expect(days.at(-1)).toBe('2026-12-31');
  });

  it('handles leap years', () => {
    expect(getCalendarDays('2028-02').at(-1)).toBe('2028-02-29');
  });
});

describe('formatDay', () => {
  it('writes day, month and year', () => {
    expect(formatDay('2026-01-31')).toBe('31/01/2026');
    expect(formatDay('')).toBe('');
  });
});
