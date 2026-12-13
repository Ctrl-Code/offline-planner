import { describe, expect, it } from 'vitest';
import { addSamples, archivedTasks, sampleTasks } from './archive';
import { emptyPlanner, rollover, type Task } from './planner';
import { inWindow } from './list';

const today = '2026-12-11'; // window 2025-12-01 .. 2027-12-31
const t = (id: string, date: string, time: string | null = null): Task => ({ id, title: id, date, time, done: false, carriedOver: false, createdAt: 0 });
const plan = (...tasks: Task[]) => ({ ...emptyPlanner(), tasks });

describe('archivedTasks', () => {
  it('is empty without tasks', () => expect(archivedTasks(emptyPlanner(), today)).toEqual([]));
  it('treats window edges as in, the days outside as archived', () => {
    const p = plan(t('before', '2025-11-30'), t('first', '2025-12-01'), t('last', '2027-12-31'), t('after', '2028-01-01'));
    expect(archivedTasks(p, today).map((g) => g.date)).toEqual(['2025-11-30', '2028-01-01']);
  });
  it('groups by date, timed first', () => {
    const g = archivedTasks(plan(t('b', '2024-01-01'), t('a', '2024-01-01', '08:00'), t('c', '2023-05-05')), today);
    expect(g.map((x) => [x.date, x.tasks.map((k) => k.id)])).toEqual([['2023-05-05', ['c']], ['2024-01-01', ['a', 'b']]]);
  });
});

describe('sampleTasks', () => {
  const samples = sampleTasks(today);
  it('are all outside the window, prefixed, with unique ids', () => {
    expect(samples.length).toBe(5);
    expect(samples.every((s) => !inWindow(s.date, today) && s.title.startsWith('Sample: '))).toBe(true);
    expect(new Set(samples.map((s) => s.id)).size).toBe(5);
  });
  it('past ones are done and survive rollover', () => {
    const p = addSamples(emptyPlanner(), samples, 'x');
    expect(rollover(p, today).tasks.map((s) => s.date)).toEqual(p.tasks.map((s) => s.date));
  });
  it('follow the window when today changes', () => {
    expect(sampleTasks('2030-06-01').every((s) => !inWindow(s.date, '2030-06-01'))).toBe(true);
  });
});
