import { plannerWindow } from './dates';
import type { Planner, Task } from './planner';

export interface ListGroup {
  date: string;
  tasks: Task[];
}

/** True when the date is inside the navigable window around today. */
export const inWindow = (date: string, today: string) => {
  const { first, last } = plannerWindow(today);
  return date >= first && date <= last;
};

/** Tasks by date ascending; within a date timed by time, then untimed in stored order. */
export function groupByDate(tasks: Task[]): ListGroup[] {
  const byDate = new Map<string, Task[]>();
  for (const t of tasks) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);
  return [...byDate.keys()].sort().map((date) => {
    const day = byDate.get(date)!;
    const timed = day.filter((t) => t.time).sort((a, b) => a.time!.localeCompare(b.time!)); // stable: ties keep stored order
    return { date, tasks: [...timed, ...day.filter((t) => !t.time)] };
  });
}

/** In-window tasks only; the rest are archived. */
export const listTasks = (p: Planner, today: string) => groupByDate(p.tasks.filter((t) => inWindow(t.date, today)));

/** First group on or after today (else the last one): where the list opens. */
export const anchorDate = (groups: ListGroup[], today: string) => (groups.find((g) => g.date >= today) ?? groups[groups.length - 1])?.date;
