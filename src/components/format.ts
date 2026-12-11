import { parseISODate } from '../lib/dates';

export const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};

export const formatDay = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  parseISODate(iso).toLocaleDateString(undefined, opts);

export const formatMonth = (iso: string) => formatDay(iso, { month: 'long', year: 'numeric' });

export const formatStamp = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The entry just changed by undo/redo; a new object each time, so repeats re-trigger. */
export interface Flash {
  id: string; // task id or note date
}
