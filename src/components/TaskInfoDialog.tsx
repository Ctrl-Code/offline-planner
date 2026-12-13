import { useEffect, useRef } from 'react';
import type { Task } from '../lib/planner';

interface Props {
  open: boolean;
  task: Task;
  disabled: boolean;
  onClose: () => void;
  onDelete: () => void;
  onClearLog: () => void;
}

export function TaskInfoDialog({ open, task, disabled, onClose, onDelete, onClearLog }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open) ref.current?.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={`info-${task.id}`} className="dialog">
      <h2 id={`info-${task.id}`} className="font-headline text-title-lg">
        Task info
      </h2>
      {open && (
        <>
          <h3 className="mt-3 text-label-lg">Current fields</h3>
          <pre className="mt-1 overflow-auto rounded bg-surface-container p-2 font-mono text-mono-sm">
            {JSON.stringify({ ...task, log: undefined }, null, 2)}
          </pre>
          <h3 className="mt-3 text-label-lg">Modification log</h3>
          <pre className="mt-1 max-h-64 overflow-auto rounded bg-surface-container p-2 font-mono text-mono-sm">
            {JSON.stringify(task.log ?? [], null, 2)}
          </pre>
        </>
      )}
      {/* Close comes first so that it, not the destructive button, gets focus */}
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn" disabled={disabled || (task.log?.length ?? 0) <= 1} onClick={onClearLog}>
          Clear log
        </button>
        <button type="button" className="btn border-error text-error hover:bg-error-container/40" disabled={disabled} onClick={onDelete}>
          Delete
        </button>
      </div>
    </dialog>
  );
}
