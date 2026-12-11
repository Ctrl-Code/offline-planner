// The view lives in the URL path (/day/2026-12-11, /month/2026-12) so a refresh keeps the page.
import { isValidISODate } from './dates';

export interface Route {
  view: 'day' | 'month';
  date: string; // day view: the day; month view: first of the month
}

export function parseRoute(path: string): Route | null {
  const [, view, value] = /^\/(day|month)\/([\d-]+)\/?$/.exec(path) ?? [];
  if (!view) return null;
  const date = view === 'day' ? value : `${value}-01`;
  return isValidISODate(date) ? { view: view as Route['view'], date } : null;
}

/** Reads the address bar. Old "/#/day/..." links still work. */
export const readRoute = ({ pathname, hash }: { pathname: string; hash: string }) =>
  parseRoute(hash.startsWith('#/') ? hash.slice(1) : pathname);

export const formatRoute = ({ view, date }: Route) => `/${view}/${view === 'day' ? date : date.slice(0, 7)}`;
