import { describe, expect, it } from 'vitest';
import { addDays, dateOfMenuDay, isIsoDate, isOrderable, isoWeekday, mondayOf, todayBerlin } from './dates';

describe('dates', () => {
  it('validates ISO dates', () => {
    expect(isIsoDate('2026-12-21')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('21.12.2026')).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });

  it('finds weekdays and Mondays', () => {
    expect(isoWeekday('2026-12-21')).toBe(1); // Monday
    expect(isoWeekday('2026-12-27')).toBe(7); // Sunday
    expect(mondayOf('2026-12-25')).toBe('2026-12-21');
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
  });

  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-26', 3)).toBe('2027-03-29');
    expect(dateOfMenuDay('2026-12-21', 3)).toBe('2026-12-23');
  });

  it('uses Berlin time for today', () => {
    // 23:30 UTC on 21 Dec is already 22 Dec in Berlin (UTC+1)
    expect(todayBerlin(new Date('2026-12-21T23:30:00Z'))).toBe('2026-12-22');
  });

  it('allows ordering only for days after today', () => {
    expect(isOrderable('2026-12-22', '2026-12-21')).toBe(true);
    expect(isOrderable('2026-12-21', '2026-12-21')).toBe(false);
    expect(isOrderable('2026-12-20', '2026-12-21')).toBe(false);
  });
});
