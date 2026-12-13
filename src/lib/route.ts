// The view lives in the URL path (/day/2026-12-11, /month/2026-12) so a refresh keeps the page.
import { addDays, addMonths, clampToWindow, isValidISODate } from './dates';

export type Route =
  | { view: 'day' | 'month'; date: string } // day view: the day; month view: first of the month
  | { view: 'list' };

export function parseRoute(path: string): Route | null {
  if (/^\/list\/?$/.test(path)) return { view: 'list' };
  const [, view, value] = /^\/(day|month)\/([\d-]+)\/?$/.exec(path) ?? [];
  if (!view) return null;
  const date = view === 'day' ? value : `${value}-01`;
  return isValidISODate(date) ? { view: view as 'day' | 'month', date } : null;
}

/** Reads the address bar. Old "/#/day/..." links still work. */
export const readRoute = ({ pathname, hash }: { pathname: string; hash: string }) =>
  parseRoute(hash.startsWith('#/') ? hash.slice(1) : pathname);

export const formatRoute = (r: Route) => (r.view === 'list' ? '/list' : `/${r.view}/${r.view === 'day' ? r.date : r.date.slice(0, 7)}`);

/** Month views are keyed by the first of the month; clamps into the planner window. */
export const clampMonth = (iso: string, today: string) => addMonths(clampToWindow(iso, today), 0);

export const clampRoute = (r: Route, today: string): Route =>
  r.view === 'list' ? r : { view: r.view, date: r.view === 'day' ? clampToWindow(r.date, today) : clampMonth(r.date, today) };

/** Previous/next day or month, kept inside the window (equal to `cur` at the edges). */
export const stepDate = (view: 'day' | 'month', cur: string, n: number, today: string) =>
  view === 'day' ? clampToWindow(addDays(cur, n), today) : clampMonth(addMonths(cur, n), today);
