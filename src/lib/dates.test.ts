import { describe, expect, it } from 'vitest';
import { addDays, addMonths, isValidISODate, monthGrid } from './dates';

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
  it('adds months to the first of the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
  });
  it('validates real calendar dates only', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-2-3')).toBe(false);
  });
  it('builds Monday-first whole weeks', () => {
    const weeks = monthGrid('2026-12-11'); // Dec 1 2026 is a Tuesday
    expect(weeks[0][0]).toEqual({ date: '2026-11-30', inMonth: false });
    expect(weeks[0][1]).toEqual({ date: '2026-12-01', inMonth: true });
    expect(weeks.at(-1)!.some((c) => c.date === '2026-12-31')).toBe(true);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(monthGrid('2021-02-01')).toHaveLength(4); // Feb 2021 starts Monday, 28 days
  });
});
