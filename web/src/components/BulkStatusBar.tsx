import { useState } from 'react';
import { changeOrderStatuses } from '../api/orders';
import {
  MAX_BULK_ORDERS,
  ORDER_STATUSES,
  type BulkStatusChangeResult,
  type OrderStatus,
  type OrderSummary,
  type SkipReason,
} from '../api/types';
import { cn } from '../lib/cn';
import { formatCount, formatCountOf } from '../lib/format';
import { actionLabel, isFinal, statusButton } from '../lib/statusActions';
import { XIcon } from './icons';
import { StatusChangeDialog } from './StatusChangeDialog';

interface BulkStatusBarProps {
  orders: OrderSummary[];   // the selected orders, on any page of the list
  elsewhere: number;        // how many of them are on other pages
  onClear: () => void;      // unselect them all
  onChanged: () => void;    // a change was made: unselect them, and fetch the list and totals again
}

// How each change is put in the bar, the question and the outcome. n: "3 orders".
const words: Record<OrderStatus, { title: (n: string) => string; cant: string; done: (n: string) => string; hint: string }> = {
  New: {
    title: n => `Move ${n} back to New?`,
    cant: 'move back to New',
    done: n => `${n} moved back to New.`,
    hint: 'For example: picked by mistake',
  },
  Picking: {
    title: n => `Start picking ${n}?`,
    cant: 'start picking',
    done: n => `Picking started for ${n}.`,
    hint: 'For example: morning pick list',
  },
  Shipped: {
    title: n => `Mark ${n} as shipped?`,
    cant: 'be marked as shipped',
    done: n => `${n} marked as shipped.`,
    hint: 'For example: DHL collection at 2pm',
  },
  Delivered: {
    title: n => `Mark ${n} as delivered?`,
    cant: 'be marked as delivered',
    done: n => `${n} marked as delivered.`,
    hint: 'For example: signed for at reception',
  },
  Cancelled: {
    title: n => `Cancel ${n}?`,
    cant: 'be cancelled',
    done: n => `${n} cancelled.`,
    hint: 'For example: the customer asked to cancel',
  },
};

// Why orders were left as they were: [one order, several].
const skipWords: Record<SkipReason, [string, string]> = {
  Moved: ['someone else changed it first', 'someone else changed them first'],
  NotFound: ['it no longer exists', 'they no longer exist'],
  NotAllowed: ['its status doesn’t allow it', 'their status doesn’t allow it'],
  NoteTooLong: ['the note was too long', 'the note was too long'],
};

// "1003", "1003 and 1004", "1003, 1004 and 1005", "1003, 1004, … and 12 more".
function listIds(ids: number[], max = 8) {
  const shown = ids.slice(0, max).map(String);
  const more = ids.length - shown.length;
  if (more > 0) return `${shown.join(', ')} and ${formatCount(more)} more`;
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
}

const ordersWord = (n: number) => (n === 1 ? 'Order' : 'Orders');

// The bulk status change, under the order list: with orders selected, the changes open to them; after a
// change, what was done and what was skipped. Every bulk change asks first: it can't be undone, and it
// reaches orders out of sight on other pages.
export function BulkStatusBar({ orders, elsewhere, onClear, onChanged }: BulkStatusBarProps) {
  const [asking, setAsking] = useState<OrderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ to: OrderStatus; result: BulkStatusChangeResult } | null>(null);

  // A new selection replaces the last outcome.
  if (orders.length > 0 && outcome) setOutcome(null);

  // The changes open to at least one selected order, in the order of an order's life (Cancel last), each
  // with the orders it applies to: the others are left as they are.
  const actions = ORDER_STATUSES.map(to => ({ to, orders: orders.filter(o => o.nextStatuses.includes(to)) })).filter(
    a => a.orders.length > 0,
  );
  const tooMany = orders.length > MAX_BULK_ORDERS;

  async function change(to: OrderStatus, targets: OrderSummary[], note: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await changeOrderStatuses({ orders: targets.map(o => ({ id: o.id, from: o.status })), to, note });
      setAsking(null);
      onChanged();
      setOutcome({ to, result });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));   // shown in the dialog, which stays open
    } finally {
      setBusy(false);
    }
  }

  if (orders.length === 0) return outcome && <Outcome {...outcome} onDismiss={() => setOutcome(null)} />;

  const asked = actions.find(a => a.to === asking);

  return (
    <div
      role="region"
      aria-label="Change the status of the selected orders"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-orange-300 bg-white px-4 py-2 text-sm dark:border-orange-500/50 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold">{formatCountOf(orders.length, 'order', 'orders')} selected</span>
        {elsewhere > 0 && (
          <span className="text-gray-500 dark:text-gray-400">({formatCount(elsewhere)} on other pages)</span>
        )}
        <button
          type="button"
          onClick={onClear}
          disabled={busy}
          className="font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
        >
          Clear selection
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tooMany ? (
          <span className="text-red-700 dark:text-red-300">
            Select up to {MAX_BULK_ORDERS} orders to change at a time.
          </span>
        ) : actions.length === 0 ? (
          <span className="text-gray-500 dark:text-gray-400">
            {orders.length === 1 ? 'Its status is final.' : 'Their statuses are final: none can change.'}
          </span>
        ) : (
          actions.map(({ to, orders: applies }) => (
            <button
              key={to}
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setAsking(to);
              }}
              className={statusButton(to)}
            >
              {to === 'Cancelled' && orders.length > 1 ? 'Cancel orders' : actionLabel[to]}
              {/* When only some selected orders can make this change: how many. */}
              {applies.length < orders.length && ` (${formatCount(applies.length)})`}
            </button>
          ))
        )}
      </div>

      {asked && (
        <BulkDialog
          to={asked.to}
          targets={asked.orders}
          skipping={orders.length - asked.orders.length}
          busy={busy}
          error={error}
          onConfirm={note => change(asked.to, asked.orders, note)}
          onBack={() => setAsking(null)}
        />
      )}
    </div>
  );
}

interface BulkDialogProps {
  to: OrderStatus;
  targets: OrderSummary[];   // the orders that will change
  skipping: number;          // selected orders this change doesn't apply to
  busy: boolean;
  error: string | null;
  onConfirm: (note: string) => void;
  onBack: () => void;
}

function BulkDialog({ to, targets, skipping, busy, error, onConfirm, onBack }: BulkDialogProps) {
  const one = targets.length === 1;
  const cancelling = to === 'Cancelled';
  return (
    <StatusChangeDialog
      to={to}
      title={words[to].title(formatCountOf(targets.length, 'order', 'orders'))}
      noteLabel={cancelling ? 'Reason, for each order’s history (optional)' : 'Note for each order’s history (optional)'}
      noteHint={words[to].hint}
      confirmLabel={cancelling && !one ? 'Cancel orders' : actionLabel[to]}
      backLabel={cancelling ? (one ? 'Keep order' : 'Keep orders') : 'Back'}
      busy={busy}
      error={error}
      onConfirm={onConfirm}
      onBack={onBack}
    >
      <p>
        {ordersWord(targets.length)} {listIds(targets.map(o => o.id).sort((a, b) => a - b), 12)}.
      </p>
      {isFinal(to) && (
        <p>
          {cancelling
            ? `Cancelling is final: ${one ? 'the order' : 'they'} can’t be reopened.`
            : `Delivered is final: ${one ? 'the' : 'their'} status can’t change after this.`}
        </p>
      )}
      {skipping > 0 && (
        <p>
          {formatCount(skipping)} other selected {skipping === 1 ? 'order' : 'orders'} can’t {words[to].cant}, so{' '}
          {skipping === 1 ? 'it' : 'they'} will be left as {skipping === 1 ? 'it is' : 'they are'}.
        </p>
      )}
    </StatusChangeDialog>
  );
}

// What a bulk change did: green when every order changed, amber when some were left as they were.
function Outcome({ to, result, onDismiss }: { to: OrderStatus; result: BulkStatusChangeResult; onDismiss: () => void }) {
  // The skipped orders, by reason.
  const byReason = new Map<SkipReason, number[]>();
  for (const { id, reason } of result.skipped) byReason.set(reason, [...(byReason.get(reason) ?? []), id]);
  const reasons = [...byReason];
  return (
    <div
      role="status"
      className={cn(
        'flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm',
        result.skipped.length === 0
          ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300'
          : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
      )}
    >
      <div className="space-y-0.5">
        <p className="font-medium">
          {result.changed.length > 0
            ? words[to].done(formatCountOf(result.changed.length, 'order', 'orders'))
            : 'No orders were changed.'}
        </p>
        {reasons.map(([reason, ids]) => (
          <p key={reason}>
            {ordersWord(ids.length)} {listIds(ids.sort((a, b) => a - b))} left as {ids.length === 1 ? 'it was' : 'they were'}:{' '}
            {skipWords[reason][ids.length === 1 ? 0 : 1]}.
          </p>
        ))}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="rounded p-0.5 opacity-70 hover:opacity-100"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
