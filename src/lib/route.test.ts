import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute, readRoute, type Route } from './route';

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
