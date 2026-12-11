import { useEffect, useRef, useState } from 'react';
import { pickSyncFile } from '../lib/storage';
import type { SyncEngine, SyncStatus } from '../lib/sync';

interface Props {
  open: boolean;
  onClose: () => void;
  onLinked: () => void;
  engine: SyncEngine;
  status: SyncStatus;
}

export function SyncDialog({ open, onClose, onLinked, engine, status }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && !ref.current?.open) {
      setMessage(null);
      ref.current?.showModal();
    }
    if (!open) ref.current?.close();
  }, [open]);

  const link = async (create: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      const file = await pickSyncFile(create);
      const error = file && (await engine.link(file));
      if (file && !error) onLinked(); // undo steps belong to the previous data
      if (error) setMessage(error);
      else if (file) onClose();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const linked = status.kind !== 'none';
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="sync-title"
      className="dialog"
    >
      <h2 id="sync-title" className="font-headline text-title-lg">
        Sync file
      </h2>
      <p className="mt-2 text-on-surface-variant">
        Link a <code className="font-mono text-mono-sm">planner.json</code> in a Syncthing folder. Before each write, and when this window regains focus, the file
        is read again. If it changed elsewhere it is loaded and your unwritten edits are applied on top of it. When linking,
        if both sides hold different data, the version not kept is saved as a backup.
      </p>
      <p className="mt-3" role="status">
        {linked ? `Linked: ${status.fileName}` : 'No file linked.'}
      </p>
      {message && (
        <p role="alert" className="mt-2 font-semibold text-error">
          {message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={busy} onClick={() => link(false)}>
          Open existing file…
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => link(true)}>
          Create new file…
        </button>
        {linked && (
          <button type="button" className="btn" disabled={busy} onClick={() => engine.unlink().then(onClose)}>
            Unlink
          </button>
        )}
        <button type="button" className="btn ml-auto" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
