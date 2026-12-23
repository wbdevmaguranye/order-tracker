import { useState } from 'react';
import { changeOrderStatuses } from '../api/orders';
import {
  MAX_BULK_ORDERS,
  MAX_MATCHING,
  ORDER_STATUSES,
  type BulkStatusChangeResult,
  type OrderStatus,
  type SelectedOrder,
  type SkipReason,
} from '../api/types';
import { cn } from '../lib/cn';
import { formatCount, formatCountOf } from '../lib/format';
import { actionIcon, actionLabel, isFinal } from '../lib/statusActions';
import { commandButton, commandIcon, CommandDivider } from './CommandBar';
import { XIcon } from './icons';
import { StatusChangeDialog } from './StatusChangeDialog';

interface BulkStatusCommandsProps {
  orders: SelectedOrder[];            // the selected orders, on any page of the list
  elsewhere: number;                  // how many of them are on other pages
  matching: number | undefined;       // how many orders match the filters, all pages; undefined until loaded
  pageAllTicked: boolean;             // every order on this page is selected: offer all matching ones
  onSelectAll: () => Promise<void>;   // select every order that matches the filters
  onClear: () => void;                // unselect them all
  onChanged: (outcome: BulkOutcome) => void; // a change was made: unselect them, fetch the list again, say what it did
}

// How each change is put on the bar, in the question and in the outcome. n: "3 orders".
const words: Record<
  OrderStatus,
  { verb: string; title: (n: string) => string; cant: string; done: (n: string) => string; hint: string }
> = {
  New: {
    verb: 'move back to New',
    title: n => `Move ${n} back to New?`,
    cant: 'move back to New',
    done: n => `${n} moved back to New.`,
    hint: 'For example: picked by mistake',
  },
  Picking: {
    verb: 'start picking',
    title: n => `Start picking ${n}?`,
    cant: 'start picking',
    done: n => `Picking started for ${n}.`,
    hint: 'For example: morning pick list',
  },
  Shipped: {
    verb: 'mark as shipped',
    title: n => `Mark ${n} as shipped?`,
    cant: 'be marked as shipped',
    done: n => `${n} marked as shipped.`,
    hint: 'For example: DHL collection at 2pm',
  },
  Delivered: {
    verb: 'mark as delivered',
    title: n => `Mark ${n} as delivered?`,
    cant: 'be marked as delivered',
    done: n => `${n} marked as delivered.`,
    hint: 'For example: signed for at reception',
  },
  Cancelled: {
    verb: 'cancel',
    title: n => `Cancel ${n}?`,
    cant: 'be cancelled',
    done: n => `${n} cancelled.`,
    hint: 'For example: the customer asked to cancel',
  },
};

// The changes always on the bar, greyed out until a selected order can make them, so they're found in the
// same place every time. Moving back to New isn't one: it shows only when a selected order can make it.
const alwaysShown: OrderStatus[] = ['Picking', 'Shipped', 'Delivered', 'Cancelled'];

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

// A change an error stopped part way: the message, and how many orders it never reached.
interface Stopped {
  message: string;
  left: number;
}

// What a bulk change did, for BulkOutcomeNotice.
export interface BulkOutcome {
  to: OrderStatus;
  result: BulkStatusChangeResult;
  stopped?: Stopped;
}

// The order list's commands: a status change for the selected orders, then what's selected. Every change
// is always there, greyed out until a selected order can make it. Every bulk change asks first: it can't
// be undone, and it reaches orders out of sight on other pages. It's sent MAX_BULK_ORDERS at a time, with
// progress.
export function BulkStatusCommands({
  orders,
  elsewhere,
  matching,
  pageAllTicked,
  onSelectAll,
  onClear,
  onChanged,
}: BulkStatusCommandsProps) {
  const [asking, setAsking] = useState<OrderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);   // orders sent so far, while a change is being saved
  const [error, setError] = useState<string | null>(null);
  const [selectingAll, setSelectingAll] = useState(false);
  const [selectAllError, setSelectAllError] = useState<string | null>(null);

  // Each change on the bar, in the order of an order's life (Cancel last), with the selected orders it
  // applies to: the others are left as they are.
  const changes = ORDER_STATUSES.map(to => ({ to, applies: orders.filter(o => o.nextStatuses.includes(to)) })).filter(
    c => alwaysShown.includes(c.to) || c.applies.length > 0,
  );
  const tooMany = orders.length > MAX_MATCHING;
  const noneCanChange = orders.length > 0 && changes.every(c => c.applies.length === 0);
  const allMatching = matching !== undefined && orders.length === matching && matching > 1;
  // With the whole page selected and more orders matching: how many, to offer selecting them all.
  const moreMatching = pageAllTicked && matching !== undefined && matching > orders.length ? matching : null;

  async function change(to: OrderStatus, targets: SelectedOrder[], note: string) {
    setBusy(true);
    setError(null);
    setDone(0);
    const result: BulkStatusChangeResult = { changed: [], skipped: [] };
    let stopped: Stopped | undefined;
    try {
      for (let i = 0; i < targets.length; i += MAX_BULK_ORDERS) {
        const batch = targets.slice(i, i + MAX_BULK_ORDERS);
        const r = await changeOrderStatuses({ orders: batch.map(o => ({ id: o.id, from: o.status })), to, note });
        result.changed.push(...r.changed);
        result.skipped.push(...r.skipped);
        setDone(i + batch.length);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const handled = result.changed.length + result.skipped.length;
      if (handled === 0) {
        setError(message);   // nothing changed: say so in the dialog, which stays open
        setBusy(false);
        return;
      }
      stopped = { message, left: targets.length - handled };   // some changed: report both
    }
    setBusy(false);
    setAsking(null);
    onChanged({ to, result, stopped });
  }

  async function selectAll() {
    setSelectingAll(true);
    setSelectAllError(null);
    try {
      await onSelectAll();
    } catch (e) {
      setSelectAllError(e instanceof Error ? e.message : String(e));
    } finally {
      setSelectingAll(false);
    }
  }

  // Why a change is greyed out, or who it leaves out: on its tooltip.
  function tip(to: OrderStatus, applies: number) {
    if (orders.length === 0) return `Select orders to ${words[to].verb}`;
    if (tooMany) return `Select up to ${formatCount(MAX_MATCHING)} orders to change at a time`;
    if (applies === 0)
      return orders.length === 1
        ? `The selected order can’t ${words[to].cant}`
        : `None of the selected orders can ${words[to].cant}`;
    if (applies < orders.length) return `${formatCount(applies)} of the ${formatCount(orders.length)} selected orders can ${words[to].cant}`;
    return undefined;
  }

  const asked = changes.find(c => c.to === asking);
  const link = 'font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400';

  return (
    <>
      <div role="group" aria-label="Change the status of the selected orders" className="flex flex-wrap items-center gap-0.5">
        {changes.map(({ to, applies }) => {
          const Icon = actionIcon[to];
          const partial = applies.length > 0 && applies.length < orders.length;
          return (
            <button
              key={to}
              type="button"
              disabled={busy || selectingAll || tooMany || applies.length === 0}
              title={tip(to, applies.length)}
              onClick={() => {
                setError(null);
                setAsking(to);
              }}
              className={commandButton}
            >
              <Icon
                className={cn(
                  commandIcon,
                  to === 'Cancelled' ? 'text-red-600 dark:text-red-400' : 'text-orange-600 dark:text-orange-400',
                )}
              />
              {to === 'Cancelled' ? 'Cancel orders' : actionLabel[to]}
              {/* When only some selected orders can make this change: how many. */}
              {partial && (
                <span className="rounded-full bg-orange-100 px-1.5 text-xs font-semibold text-orange-800 tabular-nums dark:bg-orange-500/20 dark:text-orange-200">
                  <span className="sr-only">for </span>
                  {formatCount(applies.length)}
                  <span className="sr-only"> of them</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <CommandDivider />

      {/* What's selected. It takes the rest of the line, and wraps inside it when it needs more room,
          so it stays beside the commands. */}
      <div className="flex min-h-8 min-w-56 flex-1 basis-0 flex-wrap items-center gap-x-3 gap-y-1 pl-1 text-sm">
        {orders.length === 0 ? (
          <span className="text-gray-500 dark:text-gray-400">Select orders to change their status.</span>
        ) : (
          <>
            <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-50 py-0.5 pr-0.5 pl-2 font-semibold text-orange-800 ring-1 ring-orange-200 ring-inset dark:bg-orange-500/10 dark:text-orange-200 dark:ring-orange-500/30">
              {allMatching ? `All ${formatCount(orders.length)} selected` : `${formatCount(orders.length)} selected`}
              <button
                type="button"
                onClick={onClear}
                disabled={busy || selectingAll}
                aria-label="Clear selection"
                title="Clear selection"
                className="rounded p-0.5 text-orange-700 hover:bg-orange-100 disabled:opacity-50 dark:text-orange-300 dark:hover:bg-orange-500/20"
              >
                <XIcon className="size-3.5" />
              </button>
            </span>
            {elsewhere > 0 && (
              <span className="text-gray-500 dark:text-gray-400">({formatCount(elsewhere)} on other pages)</span>
            )}
            {moreMatching !== null &&
              (moreMatching <= MAX_MATCHING ? (
                <button
                  type="button"
                  onClick={selectAll}
                  disabled={selectingAll || busy}
                  aria-label={`Select all ${formatCountOf(moreMatching, 'matching order', 'matching orders')}`}
                  className={link}
                >
                  {/* On a narrow bar, "Select all 82": the count under the bar says what they are. */}
                  {selectingAll ? (
                    'Selecting…'
                  ) : (
                    <>
                      Select all {formatCount(moreMatching)}
                      <span className="hidden @6xl:inline"> matching orders</span>
                    </>
                  )}
                </button>
              ) : (
                <span className="text-gray-500 dark:text-gray-400">
                  To select all {formatCount(moreMatching)} matching orders, narrow the filters to{' '}
                  {formatCount(MAX_MATCHING)} or fewer.
                </span>
              ))}
            {tooMany ? (
              <span className="text-red-700 dark:text-red-300">
                Select up to {formatCount(MAX_MATCHING)} orders to change at a time.
              </span>
            ) : (
              noneCanChange && (
                <span className="text-gray-500 dark:text-gray-400">
                  {orders.length === 1 ? 'Its status is final.' : 'Their statuses are final: none can change.'}
                </span>
              )
            )}
            {selectAllError && (
              <span role="alert" className="text-red-700 dark:text-red-300">
                {selectAllError}
              </span>
            )}
          </>
        )}
      </div>

      {asked && (
        <BulkDialog
          to={asked.to}
          targets={asked.applies}
          skipping={orders.length - asked.applies.length}
          busy={busy}
          done={done}
          error={error}
          onConfirm={note => change(asked.to, asked.applies, note)}
          onBack={() => setAsking(null)}
        />
      )}
    </>
  );
}

interface BulkDialogProps {
  to: OrderStatus;
  targets: SelectedOrder[];   // the orders that will change
  skipping: number;           // selected orders this change doesn't apply to
  busy: boolean;
  done: number;               // orders sent so far
  error: string | null;
  onConfirm: (note: string) => void;
  onBack: () => void;
}

function BulkDialog({ to, targets, skipping, busy, done, error, onConfirm, onBack }: BulkDialogProps) {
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
      // More than one request's worth: how far it has got.
      busyLabel={
        targets.length > MAX_BULK_ORDERS ? `Saving… ${formatCount(done)} of ${formatCount(targets.length)}` : undefined
      }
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

// What a bulk change did, under the command bar: green when every order changed, amber when some were
// left as they were, red when an error stopped it part way.
export function BulkOutcomeNotice({ to, result, stopped, onDismiss }: BulkOutcome & { onDismiss: () => void }) {
  // The skipped orders, by reason.
  const byReason = new Map<SkipReason, number[]>();
  for (const { id, reason } of result.skipped) byReason.set(reason, [...(byReason.get(reason) ?? []), id]);
  const reasons = [...byReason];

  return (
    <div
      role="status"
      className={cn(
        'flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm',
        stopped
          ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
          : result.skipped.length === 0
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
        {stopped && (
          <p>
            An error stopped the change ({stopped.message}): the other {formatCountOf(stopped.left, 'order', 'orders')}{' '}
            {stopped.left === 1 ? 'was' : 'were'} left as {stopped.left === 1 ? 'it was' : 'they were'}.
          </p>
        )}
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
