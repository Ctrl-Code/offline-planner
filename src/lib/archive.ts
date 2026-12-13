import { addTask, newId, type Planner, type Task } from './planner';
import { plannerWindow } from './dates';
import { groupByDate, inWindow, type ListGroup } from './list';

/** Tasks dated outside the planner window, grouped by date ascending. */
export const archivedTasks = (p: Planner, today: string): ListGroup[] => groupByDate(p.tasks.filter((t) => !inWindow(t.date, today)));

/** Sample tasks always outside the window. Past ones are done so rollover leaves them alone. */
export function sampleTasks(today: string, now = Date.now()): Task[] {
  const { first, last } = plannerWindow(today);
  const y = (iso: string, n: number) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;
  const mk = (title: string, date: string, done: boolean, time: string | null = null): Task => ({
    id: newId(), title: `Sample: ${title}`, date, time, done, carriedOver: false, createdAt: now,
  });
  return [
    mk('Dentist visit', y(first, -1).slice(0, 5) + '11-15', true, '10:30'),
    mk('Renew passport', y(first, -2).slice(0, 5) + '06-02', true),
    mk('Old project notes', y(first, -1).slice(0, 5) + '03-15', true),
    mk('Team offsite', y(last, 1).slice(0, 5) + '01-10', false, '09:00'),
    mk('Book summer trip', y(last, 1).slice(0, 5) + '05-20', false),
  ];
}

export const addSamples = (p: Planner, samples: Task[], at: string): Planner => samples.reduce((acc, t) => addTask(acc, t, at), p);
