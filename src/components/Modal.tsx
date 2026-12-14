import { useRef, type ReactNode, type RefObject } from 'react';

interface Props {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onClose: () => void;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}

/** Native modal <dialog>: Escape closes, a click on the backdrop (the dialog element itself) closes.
 * The padding lives on the inner box so clicks on it count as inside; the box takes focus on open. */
export function Modal({ dialogRef, onClose, labelledBy, className = 'dialog', children }: Props) {
  const pressedInside = useRef(false); // selecting text and letting go over the backdrop must not close
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className={className}
      onClose={onClose}
      onMouseDown={(e) => (pressedInside.current = e.target !== e.currentTarget)}
      onClick={(e) => e.target === e.currentTarget && !pressedInside.current && onClose()}
      onKeyDown={(e) => e.stopPropagation()} // keep app shortcuts (arrows, N, M, L, T) from firing
    >
      <div tabIndex={-1} className="p-4 outline-none sm:p-6">
        {children}
      </div>
    </dialog>
  );
}
