// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MonthView } from './MonthView';
import { emptyPlanner, type Task } from '../lib/planner';

const t = (id: string, date: string): Task => ({ id, title: id, date, time: null, done: false, carriedOver: false, createdAt: 0 });
const today = '2026-12-11'; // window 2025-12 .. 2027-12
beforeEach(() => {
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  Element.prototype.scrollIntoView = vi.fn();
});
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
    expect(screen.getAllByRole('button', { name: /^Notes for .*: / })).toHaveLength(1); // the blank one reads "empty"
    expect(screen.getByRole('button', { name: /Previous month.*October 2026, 2 notes/ }).textContent).toContain('Oct 2026 · 2 notes');
  });
});

describe('MonthView day cell', () => {
  const setup = () => {
    const openDay = vi.fn();
    const tasks = [{ ...t('a', '2026-12-15'), time: '09:00' }, t('b', '2026-12-15'), t('c', '2026-12-15')];
    render(<MonthView month="2026-12-01" today={today} planner={{ ...emptyPlanner(), tasks, notes: { '2026-12-15': 'Buy cake', '2026-12-16': 'Call home' } }} disabled={false} flash={null} update={() => {}} openDay={openDay} goMonth={() => {}} />);
    return openDay;
  };
  const note = () => screen.queryByRole('textbox') as HTMLTextAreaElement | null;

  it('top half shows the counts and opens the day, not the notes', () => {
    const openDay = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Open Tuesday, December 15, 1 timed, 2 untimed tasks' }));
    expect(openDay).toHaveBeenCalledWith('2026-12-15');
    expect(note()).toBeNull();
  });

  it('bottom half opens that day\u2019s notes in a popup; clicking outside closes it', () => {
    const openDay = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Notes for Tuesday, December 15: Buy cake' }));
    expect(screen.getByRole('dialog', { name: /Notes for .*December 15/ })).toBeTruthy();
    expect(note()!.value).toBe('Buy cake');
    expect(document.activeElement).toBe(note());
    fireEvent.click(screen.getByRole('dialog'));
    expect(note()).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Notes for Wednesday, December 16: Call home', hidden: true }));
    expect(note()!.value).toBe('Call home');
    expect(openDay).not.toHaveBeenCalled();
  });

  it('typing saves to the clicked day, one undo session per opening', () => {
    const update = vi.fn();
    const p = { ...emptyPlanner(), notes: { '2026-12-16': 'keep' } };
    render(<MonthView month="2026-12-01" today={today} planner={p} disabled={false} flash={null} update={update} openDay={() => {}} goMonth={() => {}} />);
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Notes for Tuesday, December 15, empty', hidden: true }));
    open();
    fireEvent.change(note()!, { target: { value: 'a' } });
    fireEvent.change(note()!, { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('dialog'));
    open();
    fireEvent.change(note()!, { target: { value: 'c' } });
    expect(update.mock.calls[1][0](p).notes).toEqual({ '2026-12-15': 'ab', '2026-12-16': 'keep' });
    const [s1, s2, s3] = update.mock.calls.map((c) => c[1]);
    expect(s1).toBe(s2);
    expect(s3).not.toBe(s1);
  });

  it('undo highlights the cell without opening the popup', () => {
    render(<MonthView month="2026-12-01" today={today} planner={emptyPlanner()} disabled={false} flash={{ id: '2026-12-15' }} update={() => {}} openDay={() => {}} goMonth={() => {}} />);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
