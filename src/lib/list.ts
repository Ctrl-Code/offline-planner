import type { Planner, Task } from './planner';

export interface ListGroup {
  date: string;
  tasks: Task[];
}

/** All tasks by date ascending; within a date timed by time, then untimed in stored order. */
export function listTasks(p: Planner): ListGroup[] {
  const byDate = new Map<string, Task[]>();
  for (const t of p.tasks) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);
  return [...byDate.keys()].sort().map((date) => {
    const day = byDate.get(date)!;
    const timed = day.filter((t) => t.time).sort((a, b) => a.time!.localeCompare(b.time!)); // stable: ties keep stored order
    return { date, tasks: [...timed, ...day.filter((t) => !t.time)] };
  });
}

/** First group on or after today (else the last one): where the list opens. */
export const anchorDate = (groups: ListGroup[], today: string) => (groups.find((g) => g.date >= today) ?? groups[groups.length - 1])?.date;
