import { describe, expect, it } from 'vitest';
import { clampMonth, clampRoute, stepDate, formatRoute, parseRoute, readRoute, type Route } from './route';

describe('route', () => {
  it('round-trips day and month', () => {
    const routes: Route[] = [
      { view: 'day', date: '2027-02-03' },
      { view: 'month', date: '2027-02-01' },
      { view: 'list' },
    ];
    expect(routes.map((r) => parseRoute(formatRoute(r)))).toEqual(routes);
  });

  it('rejects empty, unknown and impossible values', () => {
    for (const path of ['', '/', '/year/2026', '/day/2026-02-30', '/day/2026-12', '/month/2026-13', '/day/2026-12-11/x', '/list/x', '/lists'])
      expect(parseRoute(path)).toBeNull();
  });

  it('formats paths without a hash and tolerates a trailing slash', () => {
    expect(formatRoute({ view: 'month', date: '2026-12-01' })).toBe('/month/2026-12');
    expect(parseRoute('/day/2026-12-11/')).toEqual({ view: 'day', date: '2026-12-11' });
  });

  it('parses /list with an optional trailing slash', () => {
    expect(parseRoute('/list')).toEqual({ view: 'list' });
    expect(parseRoute('/list/')).toEqual({ view: 'list' });
    expect(formatRoute({ view: 'list' })).toBe('/list');
  });

  it('reads old hash links, which win over the path', () => {
    expect(readRoute({ pathname: '/', hash: '#/day/2026-12-11' })).toEqual({ view: 'day', date: '2026-12-11' });
    expect(readRoute({ pathname: '/month/2026-12', hash: '' })).toEqual({ view: 'month', date: '2026-12-01' });
    expect(readRoute({ pathname: '/', hash: '' })).toBeNull();
  });
});

describe('window clamping (today 2026-12-11 -> 2025-12-01 .. 2027-12-31)', () => {
  const today = '2026-12-11';
  it('clamps routes', () => {
    expect(clampRoute({ view: 'day', date: '2020-01-05' }, today)).toEqual({ view: 'day', date: '2025-12-01' });
    expect(clampRoute({ view: 'day', date: '2030-01-05' }, today)).toEqual({ view: 'day', date: '2027-12-31' });
    expect(clampRoute({ view: 'month', date: '2030-01-01' }, today)).toEqual({ view: 'month', date: '2027-12-01' });
    expect(clampRoute({ view: 'month', date: '2025-11-01' }, today)).toEqual({ view: 'month', date: '2025-12-01' });
    expect(clampRoute({ view: 'day', date: '2026-01-05' }, today)).toEqual({ view: 'day', date: '2026-01-05' });
    expect(clampRoute({ view: 'list' }, today)).toEqual({ view: 'list' });
  });
  it('clampMonth maps any date to a first-of-month in range', () => {
    expect(clampMonth('2027-12-15', today)).toBe('2027-12-01');
    expect(clampMonth('2026-03-20', today)).toBe('2026-03-01');
  });
  it('stepDate stops at the edges', () => {
    expect(stepDate('day', '2025-12-01', -1, today)).toBe('2025-12-01');
    expect(stepDate('day', '2027-12-31', 1, today)).toBe('2027-12-31');
    expect(stepDate('day', '2026-12-11', 1, today)).toBe('2026-12-12');
    expect(stepDate('month', '2025-12-01', -1, today)).toBe('2025-12-01');
    expect(stepDate('month', '2027-12-01', 1, today)).toBe('2027-12-01');
    expect(stepDate('month', '2027-11-01', 1, today)).toBe('2027-12-01');
  });
});
