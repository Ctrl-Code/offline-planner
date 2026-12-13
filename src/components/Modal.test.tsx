// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Modal } from './Modal';
import { Header } from './Header';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);

describe('Modal backdrop', () => {
  it('closes on backdrop click, not on inside click', () => {
    const onClose = vi.fn();
    render(
      <Modal dialogRef={createRef()} onClose={onClose} labelledBy="t">
        <h2 id="t">Hi</h2>
      </Modal>,
    );
    fireEvent.click(screen.getByText('Hi'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('dialog', { hidden: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when a drag starts inside and ends on the backdrop', () => {
    const onClose = vi.fn();
    render(
      <Modal dialogRef={createRef()} onClose={onClose} labelledBy="t">
        <h2 id="t">Hi</h2>
      </Modal>,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    fireEvent.mouseDown(screen.getByText('Hi'));
    fireEvent.click(dialog); // browsers send the click to the common ancestor
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Settings Archive item', () => {
  const noop = () => {};
  const show = (devMode: boolean) => {
    render(
      <Header title="t" view="day" setView={noop} onPrev={noop} onNext={noop} onToday={noop} status="" onUndo={null} onRedo={null} theme="light" toggleTheme={noop}
        onExport={noop} onImport={noop} onLink={null} onDelete={noop} onArchive={noop} canPrev canNext onCleanLogs={noop} canClean devMode={devMode} />,
    );
  };
  it('hidden when dev mode is off', () => {
    show(false);
    expect(screen.queryByText('Archive', { selector: 'button' })).toBeNull();
  });
  it('shown when dev mode is on', () => {
    show(true);
    expect(screen.getByText('Archive', { selector: 'button' })).toBeTruthy();
  });
});
