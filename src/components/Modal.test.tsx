// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Modal } from './Modal';
import { Header } from './Header';
import { describeDataFile } from './format';
import { TEST_VERSION } from '../lib/devMode';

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

describe('Settings dev-mode entries', () => {
  const noop = () => {};
  const show = (devMode: boolean) => {
    render(
      <Header title="t" view="day" setView={noop} onPrev={noop} onNext={noop} onToday={noop} status="" onUndo={null} onRedo={null} theme="light" toggleTheme={noop}
        onExport={noop} onImport={noop} onLink={null} onDelete={noop} onArchive={noop} canPrev canNext onCleanLogs={noop} canClean devMode={devMode} dataFile="planner.json" />,
    );
  };
  it('hidden when dev mode is off', () => {
    show(false);
    expect(screen.queryByText('Archive', { selector: 'button' })).toBeNull();
    expect(screen.queryByText(/Test version/)).toBeNull();
  });
  it('shown when dev mode is on', () => {
    show(true);
    expect(screen.getByText('Archive', { selector: 'button' })).toBeTruthy();
    expect(screen.getByText(`Test version ${TEST_VERSION}`)).toBeTruthy();
  });
});

describe('Settings build info', () => {
  it('shows the version in the opened sidebar', () => {
    vi.stubGlobal('__APP_VERSION__', '9.9.9');
    vi.stubGlobal('__APP_COMMIT__', 'abc1234+');
    vi.stubGlobal('__APP_BUILT__', '2026-01-02T03:04:00.000Z');
    const noop = () => {};
    render(
      <Header title="t" view="day" setView={noop} onPrev={noop} onNext={noop} onToday={noop} status="" onUndo={null} onRedo={null} theme="light" toggleTheme={noop}
        onExport={noop} onImport={noop} onLink={null} onDelete={noop} onArchive={noop} canPrev canNext onCleanLogs={noop} canClean devMode={false} dataFile="planner.json" />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText(/^Planner 9\.9\.9 · abc1234\+ · built /, { exact: false })).toBeTruthy();
    expect(screen.getByText('Data file: planner.json')).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('describes where the data lives', () => {
    expect(describeDataFile({ kind: 'none' })).toBe('This browser only (no file linked)');
    expect(describeDataFile({ kind: 'reconnect', fileName: 'p.json' })).toBe('p.json (needs reconnecting)');
    expect(describeDataFile({ kind: 'error', fileName: 'p.json', message: 'x' })).toBe('p.json (last sync failed)');
    expect(describeDataFile({ kind: 'ok', fileName: 'p.json', at: 0 })).toBe('p.json');
    expect(describeDataFile({ kind: 'ok', fileName: 'p.json', at: 1e12 })).toMatch(/^p\.json \(synced .+\)$/);
  });
});
