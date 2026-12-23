import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ApiError } from '../api/http';
import { changeOrderStatus } from '../api/orders';
import type { OrderDetail, OrderStatus } from '../api/types';
import { cn } from '../lib/cn';

// What the button for each change says.
const actionLabel: Record<OrderStatus, string> = {
  New: 'Move back to New',
  Picking: 'Start picking',
  Shipped: 'Mark as shipped',
  Delivered: 'Mark as delivered',
  Cancelled: 'Cancel order',
};

// Delivered and Cancelled are final (the API's OrderStatusRules), so the page asks before making them,
// with room for a note. Other changes take one click.
const confirmFirst = new Set<OrderStatus>(['Delivered', 'Cancelled']);

const button =
  'rounded-md border px-3 py-1.5 text-sm font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50';
const forward =
  'border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/60 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/20';
const danger =
  'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25';
const plain =
  'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800';
const tone = (to: OrderStatus) => (to === 'Cancelled' ? danger : forward);

interface OrderStatusActionsProps {
  order: OrderDetail;
  onChanged: (order: OrderDetail) => void;   // the order as the API has it after the change
  onStale: () => void;                       // someone else changed it first: fetch it again
}

// Buttons for the changes the order's status allows now (the API sends them as nextStatuses).
export function OrderStatusActions({ order, onChanged, onStale }: OrderStatusActionsProps) {
  const [asking, setAsking] = useState<OrderStatus | null>(null);   // the final change being confirmed
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(to: OrderStatus, note?: string) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await changeOrderStatus(order.id, { from: order.status, to, note }));
      setAsking(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      if (e instanceof ApiError && e.status === 409) {
        setAsking(null);   // the question no longer applies: show the order as it is now
        onStale();
      }
    } finally {
      setBusy(false);
    }
  }

  function choose(event: MouseEvent, to: OrderStatus) {
    // The second click of a double click would land on the next step's button, which takes the
    // first one's place: "Start picking" twice would also mark the order shipped.
    if (event.detail > 1) return;
    if (confirmFirst.has(to)) {
      setError(null);
      setAsking(to);
    } else {
      void change(to);
    }
  }

  if (order.nextStatuses.length === 0 && !error) return null;   // Delivered or Cancelled: nothing left to do

  return (
    <div className="ml-auto flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-2">
        {order.nextStatuses.map(to => (
          <button key={to} type="button" disabled={busy} onClick={e => choose(e, to)} className={cn(button, tone(to))}>
            {actionLabel[to]}
          </button>
        ))}
      </div>
      {error && !asking && (
        <p role="alert" className="max-w-sm text-right text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {asking && (
        <ConfirmChange
          orderId={order.id}
          to={asking}
          busy={busy}
          error={error}
          onConfirm={note => change(asking, note)}
          onBack={() => setAsking(null)}
        />
      )}
    </div>
  );
}

const confirmText = {
  Delivered: {
    title: (id: number) => `Mark order ${id} as delivered?`,
    body: 'Delivered is final: the status can’t change after this.',
    note: 'Note (optional)',
    hint: 'For example: signed for at reception',
    back: 'Back',
  },
  Cancelled: {
    title: (id: number) => `Cancel order ${id}?`,
    body: 'Cancelling is final: the order can’t be reopened.',
    note: 'Reason (optional)',
    hint: 'For example: the customer asked to cancel',
    back: 'Keep order',
  },
};

interface ConfirmChangeProps {
  orderId: number;
  to: OrderStatus;
  busy: boolean;
  error: string | null;
  onConfirm: (note: string) => void;
  onBack: () => void;
}

// A modal dialog (the browser's own <dialog>: it keeps focus inside and closes on Escape). Shown while
// it's mounted.
function ConfirmChange({ orderId, to, busy, error, onConfirm, onBack }: ConfirmChangeProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');
  const text = to === 'Cancelled' ? confirmText.Cancelled : confirmText.Delivered;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();   // (React's dev double run would open it twice)
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-change-title"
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
        <h2 id="confirm-change-title" className="text-lg font-semibold">
          {text.title(orderId)}
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{text.body}</p>

        <label className="mt-4 block text-sm font-medium">
          {text.note}
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={text.hint}
            className="mt-1 block w-full resize-y rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-normal focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none dark:border-gray-700 dark:bg-gray-950"
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onBack} className={cn(button, plain)}>
            {text.back}
          </button>
          <button type="submit" disabled={busy} className={cn(button, tone(to))}>
            {busy ? 'Saving…' : actionLabel[to]}
          </button>
        </div>
      </form>
    </dialog>
  );
}
