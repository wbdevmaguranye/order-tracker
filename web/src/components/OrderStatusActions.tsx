import { useId, useState, type MouseEvent } from 'react';
import { ApiError } from '../api/http';
import { changeOrderStatus } from '../api/orders';
import { ORDER_STATUSES, type OrderDetail, type OrderStatus } from '../api/types';
import { cn } from '../lib/cn';
import { inputClass, labelClass } from '../lib/forms';
import { addressOnOneLine, CARRIERS } from '../lib/shipping';
import { actionIcon, actionLabel, barStatuses, cantPhrase, isFinal } from '../lib/statusActions';
import { commandButton, commandIcon, CommandDivider } from './CommandBar';
import { StatusChangeDialog } from './StatusChangeDialog';

interface OrderStatusActionsProps {
  order: OrderDetail;
  onChanged: (order: OrderDetail) => void;   // the order as the API has it after the change
  onStale: () => void;                       // someone else changed it first: fetch it again
}

// The order page's commands: a status change, in the same places as on the order list's command bar,
// greyed out unless the order's status allows it now (the API sends those as nextStatuses). Shipping
// asks for the carrier and tracking number, and the final changes (Delivered, Cancelled) ask first; each
// with room for a note. Starting to pick takes one click.
export function OrderStatusActions({ order, onChanged, onStale }: OrderStatusActionsProps) {
  const [asking, setAsking] = useState<OrderStatus | null>(null);   // the change being asked about
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const carriersId = useId();

  const shown = ORDER_STATUSES.filter(to => barStatuses.includes(to) || order.nextStatuses.includes(to));

  async function change(to: OrderStatus, note?: string) {
    setBusy(true);
    setError(null);
    const tracking = to === 'Shipped' ? { carrier, trackingNumber } : {};
    try {
      onChanged(await changeOrderStatus(order.id, { from: order.status, to, note, ...tracking }));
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
    // A double click is one click: its second click must not make another change.
    if (event.detail > 1) return;
    if (isFinal(to) || to === 'Shipped') {
      setError(null);
      // Any carrier and tracking number given while picking, to keep or correct.
      setCarrier(order.carrier ?? '');
      setTrackingNumber(order.trackingNumber ?? '');
      setAsking(to);
    } else {
      void change(to);
    }
  }

  // Why a change is greyed out: on its tooltip.
  const tip = (to: OrderStatus) =>
    order.nextStatuses.includes(to)
      ? undefined
      : isFinal(order.status)
        ? `${order.status} is final: this order’s status can’t change`
        : `A ${order.status} order can’t ${cantPhrase[to]}`;

  const message = error && !asking ? error : isFinal(order.status) ? `${order.status} is final: its status can’t change.` : null;

  return (
    <>
      <div role="group" aria-label="Change this order’s status" className="flex flex-wrap items-center gap-0.5">
        {shown.map(to => {
          const Icon = actionIcon[to];
          return (
            <button
              key={to}
              type="button"
              disabled={busy || !order.nextStatuses.includes(to)}
              title={tip(to)}
              onClick={e => choose(e, to)}
              className={commandButton}
            >
              <Icon
                className={cn(
                  commandIcon,
                  to === 'Cancelled' ? 'text-red-600 dark:text-red-400' : 'text-orange-600 dark:text-orange-400',
                )}
              />
              {actionLabel[to]}
            </button>
          );
        })}
      </div>

      {message && (
        <>
          <CommandDivider />
          <p
            role={error ? 'alert' : undefined}
            className={cn(
              'flex min-h-8 min-w-56 flex-1 basis-0 items-center pl-1 text-sm',
              error ? 'text-red-700 dark:text-red-300' : 'text-gray-500 dark:text-gray-400',
            )}
          >
            {message}
          </p>
        </>
      )}

      {asking && (
        <StatusChangeDialog
          to={asking}
          busy={busy}
          error={error}
          onConfirm={note => change(asking, note)}
          onBack={() => setAsking(null)}
          confirmLabel={actionLabel[asking]}
          {...(asking === 'Shipped'
            ? {
                title: `Mark order ${order.id} as shipped?`,
                children: order.shippingAddress ? (
                  <p>It goes to {addressOnOneLine(order.shippingAddress)}.</p>
                ) : (
                  <p className="text-amber-700 dark:text-amber-300">
                    This order has no shipping address. Add one first, under Shipping, unless it’s going another way.
                  </p>
                ),
                fields: (
                  <>
                    <label className={labelClass}>
                      Carrier
                      <input
                        value={carrier}
                        onChange={e => setCarrier(e.target.value)}
                        list={carriersId}
                        maxLength={40}
                        placeholder="For example: Royal Mail"
                        className={inputClass}
                      />
                      <datalist id={carriersId}>
                        {CARRIERS.map(c => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </label>
                    <label className={labelClass}>
                      Tracking number
                      <input
                        value={trackingNumber}
                        onChange={e => setTrackingNumber(e.target.value)}
                        maxLength={60}
                        className={inputClass}
                      />
                    </label>
                  </>
                ),
                noteLabel: 'Note (optional)',
                noteHint: 'For example: collected at 2pm',
                backLabel: 'Back',
              }
            : asking === 'Cancelled'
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
    </>
  );
}
