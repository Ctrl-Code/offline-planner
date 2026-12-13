import { describe, expect, it } from 'vitest';
import { addDays, addMonths, clampToWindow, isValidISODate, monthGrid, plannerWindow } from './dates';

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

describe('plannerWindow', () => {
  it('spans 12 whole months either side of today’s month', () => {
    expect(plannerWindow('2026-12-11')).toEqual({ first: '2025-12-01', last: '2027-12-31' });
    expect(plannerWindow('2026-03-31')).toEqual({ first: '2025-03-01', last: '2027-03-31' });
    expect(plannerWindow('2028-02-29')).toEqual({ first: '2027-02-01', last: '2029-02-28' });
  });
  it('clamps dates into the window', () => {
    expect(clampToWindow('2020-01-05', '2026-12-11')).toBe('2025-12-01');
    expect(clampToWindow('2030-06-01', '2026-12-11')).toBe('2027-12-31');
    expect(clampToWindow('2026-06-15', '2026-12-11')).toBe('2026-06-15');
  });
});
