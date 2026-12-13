// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadDevMode, saveDevMode, tapCounter } from './devMode';

const taps = (c: (n: number) => boolean, count: number, start = 0, gap = 100) =>
  Array.from({ length: count }, (_, i) => c(start + i * gap)).filter(Boolean).length;

describe('tapCounter', () => {
  it('fires on the 9th tap within 3s', () => expect(taps(tapCounter(), 9)).toBe(1));
  it('does not fire on 8 taps', () => expect(taps(tapCounter(), 8)).toBe(0));
  it('does not fire when taps spread over more than 3s', () => expect(taps(tapCounter(), 20, 0, 500)).toBe(0));
  it('resets after firing: needs 9 more', () => {
    const c = tapCounter();
    expect(taps(c, 9)).toBe(1);
    expect(taps(c, 8, 2000)).toBe(0);
    expect(c(2800)).toBe(true);
  });
});

describe('flag storage', () => {
  beforeEach(() => localStorage.clear());
  it('persists to localStorage', () => {
    expect(loadDevMode()).toBe(false);
    saveDevMode(true);
    expect(loadDevMode()).toBe(true);
    saveDevMode(false);
    expect(loadDevMode()).toBe(false);
  });
});
