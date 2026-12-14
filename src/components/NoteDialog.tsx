import { useEffect, useRef } from 'react';
import { newId, setNote, type Planner } from '../lib/planner';
import { Modal } from './Modal';
import { formatDay } from './format';

interface Props {
  date: string | null; // null: closed
  planner: Planner;
  disabled: boolean;
  onClose: () => void;
  update: (fn: (p: Planner) => Planner, session?: string) => void;
}

/** Notes of one day. Saves while typing, so closing needs no confirmation. */
export function NoteDialog({ date, planner, disabled, onClose, update }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const session = useRef(''); // renewed on opening: one undo step per visit
  useEffect(() => {
    if (!date) return ref.current?.close();
    session.current = newId();
    if (!ref.current?.open) ref.current?.showModal();
    const el = input.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [date]);

  return (
    // At the top on touch screens, so the on-screen keyboard does not cover the text.
    <Modal dialogRef={ref} onClose={onClose} labelledBy="note-title" className="dialog print:hidden touch:mt-[max(1rem,env(safe-area-inset-top))]">
      <h2 id="note-title" className="font-headline text-title-lg">
        {date && `Notes for ${formatDay(date)}`}
      </h2>
      {date && (
        <textarea
          ref={input}
          aria-labelledby="note-title"
          className="mt-3 h-48 w-full resize-y rounded border border-outline bg-card p-2 text-body-md focus:border-primary touch:max-h-[40dvh] touch:text-body-lg"
          placeholder="Write a note…"
          value={planner.notes[date] ?? ''}
          disabled={disabled}
          onChange={(e) => {
            const text = e.target.value; // read now: edits can be replayed later
            update((p) => setNote(p, date, text), session.current);
          }}
        />
      )}
    </Modal>
  );
}
