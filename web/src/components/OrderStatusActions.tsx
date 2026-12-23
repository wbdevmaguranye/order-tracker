import { useState, type MouseEvent } from 'react';
import { ApiError } from '../api/http';
import { changeOrderStatus } from '../api/orders';
import type { OrderDetail, OrderStatus } from '../api/types';
import { actionLabel, isFinal, statusButton } from '../lib/statusActions';
import { StatusChangeDialog } from './StatusChangeDialog';

interface OrderStatusActionsProps {
  order: OrderDetail;
  onChanged: (order: OrderDetail) => void;   // the order as the API has it after the change
  onStale: () => void;                       // someone else changed it first: fetch it again
}

// Buttons for the changes the order's status allows now (the API sends them as nextStatuses). The final
// ones (Delivered, Cancelled) ask first, with room for a note; the others take one click.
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
    if (isFinal(to)) {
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
          <button key={to} type="button" disabled={busy} onClick={e => choose(e, to)} className={statusButton(to)}>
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
        <StatusChangeDialog
          to={asking}
          busy={busy}
          error={error}
          onConfirm={note => change(asking, note)}
          onBack={() => setAsking(null)}
          confirmLabel={actionLabel[asking]}
          {...(asking === 'Cancelled'
            ? {
                title: `Cancel order ${order.id}?`,
                children: <p>Cancelling is final: the order can’t be reopened.</p>,
                noteLabel: 'Reason (optional)',
                noteHint: 'For example: the customer asked to cancel',
                backLabel: 'Keep order',
              }
            : {
                title: `Mark order ${order.id} as delivered?`,
                children: <p>Delivered is final: the status can’t change after this.</p>,
                noteLabel: 'Note (optional)',
                noteHint: 'For example: signed for at reception',
                backLabel: 'Back',
              })}
        />
      )}
    </div>
  );
}
