// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MonthView } from './MonthView';
import { emptyPlanner, type Task } from '../lib/planner';

const t = (id: string, date: string): Task => ({ id, title: id, date, time: null, done: false, carriedOver: false, createdAt: 0 });
const today = '2026-12-11'; // window 2025-12 .. 2027-12
afterEach(cleanup);

const show = (tasks: Task[], month = '2026-12-01') => {
  const goMonth = vi.fn();
  render(<MonthView month={month} today={today} planner={{ ...emptyPlanner(), tasks }} disabled={false} flash={null} update={() => {}} openDay={() => {}} goMonth={goMonth} />);
  return goMonth;
};
const jumps = () => screen.queryAllByRole('button', { name: /month with tasks or notes/ });

describe('MonthView toolbar', () => {
  it('offers only window years and disables out-of-window months', () => {
    show([]);
    const years = screen.getAllByRole('option').filter((o) => /^\d{4}$/.test(o.textContent!)).map((o) => o.textContent);
    expect(years).toEqual(['2025', '2026', '2027']);
    const months = (name: string) => screen.getAllByRole('option', { name }) as HTMLOptionElement[];
    expect(months('December').map((o) => o.disabled)).toEqual([false]);
    expect((months('January')[0]).disabled).toBe(false); // 2026-01 is in the window
  });

  it('disables edge-year months outside the window', () => {
    show([], '2025-12-01');
    expect((screen.getByRole('option', { name: 'November' }) as HTMLOptionElement).disabled).toBe(true);
    expect((screen.getByRole('option', { name: 'December' }) as HTMLOptionElement).disabled).toBe(false);
  });

  it('ignores out-of-window tasks and hides the separator with one button', () => {
    show([t('old', '2025-06-01'), t('far', '2028-03-01'), t('n', '2027-03-05')]);
    expect(jumps().map((b) => b.getAttribute('aria-label'))).toEqual(['Next month with tasks or notes: March 2027, 1 task']);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('shows the separator with both buttons and jumps to the month', () => {
    const goMonth = show([t('a', '2026-02-03'), t('b', '2027-03-05')]);
    expect(jumps()).toHaveLength(2);
    expect(screen.getByRole('separator')).toBeTruthy();
    fireEvent.click(jumps()[0]);
    expect(goMonth).toHaveBeenCalledWith('2026-02-01');
    fireEvent.click(jumps()[1]);
    expect(goMonth).toHaveBeenCalledWith('2027-03-01');
  });

  it('shows notes in the jump label and a note indicator only for non-blank notes', () => {
    const notes = { '2026-11-05': 'hi', '2026-11-06': '  ', '2026-10-01': 'a', '2026-10-02': 'b' };
    render(<MonthView month="2026-12-01" today={today} planner={{ ...emptyPlanner(), tasks: [t('x', '2026-10-03')], notes }} disabled={false} flash={null} update={() => {}} openDay={() => {}} goMonth={() => {}} />);
    expect(screen.getByRole('button', { name: /Previous month with tasks or notes: November 2026, 1 note$/ }).textContent).toContain('Nov 2026 · 1 note');
    cleanup();
    render(<MonthView month="2026-11-01" today={today} planner={{ ...emptyPlanner(), tasks: [], notes }} disabled={false} flash={null} update={() => {}} openDay={() => {}} goMonth={() => {}} />);
    expect(screen.getAllByRole('img', { name: 'has a note' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Previous month.*October 2026, 2 notes/ }).textContent).toContain('Oct 2026 · 2 notes');
  });
});
