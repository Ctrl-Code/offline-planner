// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TaskItem } from './TaskItem';
import type { Task } from '../lib/planner';

const t = (date: string): Task => ({ id: 'a', title: 'Job', date, time: null, done: false, carriedOver: false, createdAt: 0 });
const show = (date: string) => render(<ul><TaskItem task={t(date)} disabled={false} flash={null} update={() => {}} notify={() => {}} /></ul>);
HTMLDialogElement.prototype.close ??= () => {};
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('TaskItem', () => {
  it('mutes a past task, not a today task', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 12));
    show('2026-12-10');
    expect(screen.getByTitle('Edit').className).toContain('text-on-surface-variant');
    cleanup();
    show('2026-12-11');
    expect(screen.getByTitle('Edit').className).not.toContain('text-on-surface-variant');
  });
});
