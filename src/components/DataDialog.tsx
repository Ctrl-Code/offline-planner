import { useEffect, useRef, useState } from 'react';
import { parsePlanner } from '../lib/planner';
import { downloadJSON } from '../lib/storage';
import type { Backup, LocalStore } from '../lib/sync';
import { formatStamp } from './format';

interface Props {
  open: boolean;
  onClose: () => void;
  store: LocalStore;
  deleteAll: () => Promise<string | null>;
  canDelete: boolean;
  fileName: string | null; // linked sync file
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function summary(text: string) {
  const r = parsePlanner(text);
  if (!r.ok) return 'Unreadable data (download is the raw copy)';
  return `${r.planner.tasks.length} tasks, ${Object.keys(r.planner.notes).length} notes`;
}

export function DataDialog({ open, onClose, store, deleteAll, canDelete, fileName }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => store.listBackups().then(setBackups, (e) => setMessage(`Could not list backups: ${errText(e)}`));

  useEffect(() => {
    if (open && !ref.current?.open) {
      setMessage(null);
      void refresh();
      ref.current?.showModal();
    }
    if (!open) ref.current?.close();
  }, [open]);

  const run = async (job: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await job());
    } catch (e) {
      setMessage(errText(e));
    }
    await refresh();
    setBusy(false);
  };

  const removeAll = () => run(async () => (await deleteAll()) ?? 'All data deleted. The backup is listed below.');

  const removeBackup = (b: Backup) => {
    if (!window.confirm(`Permanently delete the backup from ${formatStamp(b.at)}? This cannot be undone.`)) return;
    void run(async () => {
      await store.deleteBackup(b.key);
      return 'Backup deleted.';
    });
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="data-title"
      className="dialog"
    >
      <h2 id="data-title" className="font-headline text-title-lg">
        Delete data
      </h2>
      <p className="mt-2">
        All tasks and notes will be removed. A backup copy is kept on this device only.
        {fileName && (
          <strong> The linked sync file {fileName} is emptied too, and your other devices will receive the empty planner.</strong>
        )}
        {!fileName && ' No sync file is linked. (A linked file would be emptied too, and sent to your other devices.)'}
      </p>
      {/* Close comes first so that it, not the destructive button, gets focus */}
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn border-error text-error hover:bg-error-container/40" disabled={busy || !canDelete} onClick={removeAll}>
          Delete all data
        </button>
      </div>
      <p className="mt-2 font-semibold" role="status">
        {message}
      </p>

      <h3 className="mt-3 text-label-lg">Backups on this device</h3>
      {!backups.length && <p className="mt-1 text-on-surface-variant">None.</p>}
      <ul>
        {backups.map((b) => (
          <li key={b.key} className="border-b border-outline-variant/60 py-2">
            <p>{formatStamp(b.at)}</p>
            <p className="text-on-surface-variant">{summary(b.text)}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => downloadJSON(b.text, `planner-backup-${b.at}.json`)}>
                Download
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => removeBackup(b)}>
                Delete permanently
              </button>
            </div>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
