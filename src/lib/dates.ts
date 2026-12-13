// Dates are local calendar days stored as "YYYY-MM-DD"; noon avoids DST edge cases.

const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = () => toISODate(new Date());

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function isValidISODate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && toISODate(parseISODate(s)) === s;
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** First day of the month `n` months after the month containing `iso`. */
export function addMonths(iso: string, n: number): string {
  const d = parseISODate(iso);
  return toISODate(new Date(d.getFullYear(), d.getMonth() + n, 1, 12));
}

export interface MonthCell {
  date: string;
  inMonth: boolean;
}

/** Whole Monday-first weeks covering the month that contains `iso`. */
export function monthGrid(iso: string): MonthCell[][] {
  const d = parseISODate(iso);
  const first = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  let cursor = addDays(toISODate(first), -offset);
  const weeks: MonthCell[][] = [];
  do {
    const week: MonthCell[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({ date: cursor, inMonth: parseISODate(cursor).getMonth() === d.getMonth() });
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  } while (parseISODate(cursor).getMonth() === d.getMonth());
  return weeks;
}

/** The planner's visible range: 12 whole months either side of today's month (Dec 2026 -> Dec 2025 .. Dec 2027). Tasks outside it are archived. */
export function plannerWindow(today: string) {
  return { first: addMonths(today, -12), last: addDays(addMonths(today, 13), -1) };
}

/** Clamps an ISO date into the planner window. */
export const clampToWindow = (iso: string, today: string) => {
  const { first, last } = plannerWindow(today);
  return iso < first ? first : iso > last ? last : iso;
};
