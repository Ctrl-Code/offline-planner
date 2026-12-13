// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ArchiveDialog } from './ArchiveDialog';
import { emptyPlanner } from '../lib/planner';

beforeEach(() => {
  // jsdom lacks <dialog> modal methods
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);

const show = (devMode: boolean) =>
  render(<ArchiveDialog open onClose={() => {}} planner={emptyPlanner()} today="2026-12-11" disabled={false} devMode={devMode} update={() => {}} />);

describe('ArchiveDialog sample tasks', () => {
  it('is hidden when dev mode is off', () => {
    show(false);
    expect(screen.queryByText('Add sample tasks')).toBeNull();
  });
  it('is shown when dev mode is on', () => {
    show(true);
    expect(screen.getByText('Add sample tasks')).toBeTruthy();
  });
});
