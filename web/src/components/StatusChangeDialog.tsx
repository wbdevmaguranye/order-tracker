import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { OrderStatus } from '../api/types';
import { plainButton, statusButton } from '../lib/statusActions';

interface StatusChangeDialogProps {
  to: OrderStatus;            // the change being confirmed: colours the confirm button
  title: string;
  children: ReactNode;        // what will happen, and to which orders
  fields?: ReactNode;         // boxes to fill in before the note, such as the carrier when shipping
  noteLabel: string;
  noteHint: string;
  confirmLabel: string;
  backLabel: string;
  busy: boolean;              // the change is being saved
  busyLabel?: string;         // the confirm button's text meanwhile: "Saving…" unless given, e.g. with progress
  error: string | null;
  onConfirm: (note: string) => void;
  onBack: () => void;
}

// Asks before a status change, with room for a note that goes into the history. A modal dialog: the
// browser's own <dialog>, which keeps focus inside and closes on Escape. Open while it's mounted.
export function StatusChangeDialog({
  to,
  title,
  children,
  fields,
  noteLabel,
  noteHint,
  confirmLabel,
  backLabel,
  busy,
  busyLabel = 'Saving…',
  error,
  onConfirm,
  onBack,
}: StatusChangeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [note, setNote] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();   // (React's dev double run would open it twice)
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={e => { if (busy) e.preventDefault(); }}   // Escape: not while the change is being saved
      onClose={onBack}
      className="m-auto w-full max-w-md rounded-lg border border-gray-200 bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/40 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-100"
    >
      <form
        onSubmit={e => {
          e.preventDefault();
          onConfirm(note);
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <div className="mt-1 space-y-2 text-sm text-gray-600 dark:text-gray-400">{children}</div>

        {fields && <div className="mt-4 space-y-3">{fields}</div>}

        <label className="mt-4 block text-sm font-medium">
          {noteLabel}
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={noteHint}
            className="mt-1 block w-full resize-y rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-normal focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none dark:border-gray-700 dark:bg-gray-950"
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onBack} className={plainButton}>
            {backLabel}
          </button>
          <button type="submit" disabled={busy} className={statusButton(to)}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
