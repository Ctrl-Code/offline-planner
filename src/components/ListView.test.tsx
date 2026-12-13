// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ListView } from './ListView';
import { emptyPlanner, type Task } from '../lib/planner';

const t = (id: string, date: string, time: string | null = null): Task => ({ id, title: id, date, time, done: false, carriedOver: false, createdAt: 0 });
const plan = (...tasks: Task[]) => ({ ...emptyPlanner(), tasks });
const today = '2026-12-11';
const planner = plan(t('past', '2026-12-01'), t('now', today, '09:00'), t('later', '2026-12-20'));

let scroll: ReturnType<typeof vi.fn>;
beforeEach(() => {
  // Newer Chromium returns a Promise from scrollIntoView; that is what crashed leaving the list.
  scroll = vi.fn(() => Promise.resolve());
  Element.prototype.scrollIntoView = scroll as unknown as Element['scrollIntoView'];
});
afterEach(cleanup);

describe('ListView', () => {
  it('unmounts cleanly when scrollIntoView returns a Promise (list -> day/month)', () => {
    const { unmount } = render(<ListView planner={planner} today={today} openTask={() => {}} />);
    expect(() => unmount()).not.toThrow();
  });

  it('scrolls today’s group into view once, not on later updates', () => {
    const { rerender } = render(<ListView planner={planner} today={today} openTask={() => {}} />);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect((scroll.mock.contexts[0] as Element).getAttribute('aria-labelledby')).toBe(`list-${today}`);
    rerender(<ListView planner={plan(...planner.tasks, t('new', today))} today={today} openTask={() => {}} />);
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('mutes past tasks only', () => {
    render(<ListView planner={planner} today={today} openTask={() => {}} />);
    expect(screen.getByText('past').className).toContain('text-on-surface-variant');
    expect(screen.getByText('now').className).not.toContain('text-on-surface-variant');
  });

  it('opens the clicked task', () => {
    const openTask = vi.fn();
    render(<ListView planner={planner} today={today} openTask={openTask} />);
    fireEvent.click(screen.getByRole('button', { name: /later/ }));
    expect(openTask).toHaveBeenCalledWith(expect.objectContaining({ id: 'later', date: '2026-12-20' }));
  });

  it('lists groups in date order', () => {
    render(<ListView planner={planner} today={today} openTask={() => {}} />);
    expect(screen.getAllByRole('heading').map((h) => h.id)).toEqual(['list-2026-12-01', `list-${today}`, 'list-2026-12-20']);
  });

  it('hides archived (out-of-window) tasks', () => {
    render(<ListView planner={plan(t('old', '2025-11-30'), t('now', today), t('far', '2028-01-01'))} today={today} openTask={() => {}} />);
    expect(screen.queryByText('old')).toBeNull();
    expect(screen.queryByText('far')).toBeNull();
    screen.getByText('now');
  });

  it('shows the empty state and unmounts cleanly without tasks', () => {
    const { unmount } = render(<ListView planner={emptyPlanner()} today={today} openTask={() => {}} />);
    screen.getByText('No tasks yet.');
    expect(scroll).not.toHaveBeenCalled();
    expect(() => unmount()).not.toThrow();
  });
});
