import { parseISODate } from '../lib/dates';
import type { SyncStatus } from '../lib/sync';

export const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};

export const formatDay = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  parseISODate(iso).toLocaleDateString(undefined, opts);

export const formatMonth = (iso: string) => formatDay(iso, { month: 'long', year: 'numeric' });

export const formatStamp = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Where the planner data lives. Browsers reveal a linked file's name, never its folder. */
export const describeDataFile = (s: SyncStatus) => {
  if (s.kind === 'none') return 'This browser only (no file linked)';
  if (s.kind === 'reconnect') return `${s.fileName} (needs reconnecting)`;
  if (s.kind === 'error') return `${s.fileName} (last sync failed)`;
  return s.at ? `${s.fileName} (synced ${formatStamp(s.at)})` : s.fileName;
};

/** The entry just changed by undo/redo; a new object each time, so repeats re-trigger. */
export interface Flash {
  id: string; // task id or note date
}
