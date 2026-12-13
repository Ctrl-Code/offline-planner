import { describe, expect, it } from 'vitest';
import { anchorDate, listTasks } from './list';
import { emptyPlanner, type Task } from './planner';

const t = (id: string, date: string, time: string | null = null): Task => ({ id, title: id, date, time, done: false, carriedOver: false, createdAt: 0 });
const plan = (...tasks: Task[]) => ({ ...emptyPlanner(), tasks });

describe('listTasks', () => {
  it('is empty without tasks', () => expect(listTasks(emptyPlanner())).toEqual([]));

  it('sorts dates ascending, timed by time first, then untimed in stored order', () => {
    const groups = listTasks(plan(t('u1', '2026-12-12'), t('late', '2026-12-11', '18:00'), t('u2', '2026-12-11'), t('early', '2026-12-11', '09:30'), t('u3', '2026-12-11'), t('old', '2026-01-02')));
    expect(groups.map((g) => g.date)).toEqual(['2026-01-02', '2026-12-11', '2026-12-12']);
    expect(groups[1].tasks.map((x) => x.id)).toEqual(['early', 'late', 'u2', 'u3']);
  });

  it('does not mutate the planner', () => {
    const p = plan(t('b', '2026-12-12'), t('a', '2026-12-11'));
    listTasks(p);
    expect(p.tasks.map((x) => x.id)).toEqual(['b', 'a']);
  });
});

describe('anchorDate', () => {
  const g = listTasks(plan(t('a', '2026-12-01'), t('b', '2026-12-11'), t('c', '2026-12-20')));
  it('picks today, else the next date, else the last', () => {
    expect(anchorDate(g, '2026-12-11')).toBe('2026-12-11');
    expect(anchorDate(g, '2026-12-12')).toBe('2026-12-20');
    expect(anchorDate(g, '2027-01-01')).toBe('2026-12-20');
    expect(anchorDate([], '2026-12-11')).toBeUndefined();
  });
});
