import { useState, type ReactNode } from 'react';
import type { OrderStatus } from '../api/types';
import { cn } from '../lib/cn';
import { inputClass, labelClass } from '../lib/forms';
import { plainButton, statusButton } from '../lib/statusActions';
import { Modal } from './Modal';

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

// Asks before a status change, with room for a note that goes into the history. A Modal, like the
// others: Escape, × or a click outside goes back. It starts on the first box. Open while it's mounted.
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
  const [note, setNote] = useState('');

  return (
    <Modal
      title={title}
      onSubmit={() => onConfirm(note)}
      onClose={onBack}
      busy={busy}
      error={error}
      actions={
        <>
          <button type="button" disabled={busy} onClick={onBack} className={plainButton}>
            {backLabel}
          </button>
          <button type="submit" disabled={busy} className={statusButton(to)}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </>
      }
    >
      <div className="space-y-2 text-gray-600 dark:text-gray-400">{children}</div>
      <div className="space-y-5" data-autofocus>
        {fields}
        <label className={labelClass}>
          {noteLabel}
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={noteHint}
            className={cn(inputClass, 'resize-y')}
          />
        </label>
      </div>
    </Modal>
  );
}
