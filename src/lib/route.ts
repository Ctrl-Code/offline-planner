// The view lives in the URL path (/day/2026-12-11, /month/2026-12) so a refresh keeps the page.
import { isValidISODate } from './dates';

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
