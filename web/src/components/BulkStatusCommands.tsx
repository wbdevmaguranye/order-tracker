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
import { actionIcon, actionLabel, barStatuses, cantPhrase, isFinal } from '../lib/statusActions';
import { commandIcon, CommandDivider, selectionButton, selectionDivider } from './CommandBar';
import { XIcon } from './icons';
import { StatusChangeDialog } from './StatusChangeDialog';

interface BulkStatusCommandsProps {
  orders: SelectedOrder[];            // the selected orders, on any page of the list (at least one)
  elsewhere: number;                  // how many of them are on other pages
  matching: number | undefined;       // how many orders match the filters, all pages; undefined until loaded
  onSelectAll: () => Promise<void>;   // select every order that matches the filters
  onClear: () => void;                // unselect them all
  onChanged: (outcome: BulkOutcome) => void; // a change was made: unselect them, fetch the list again, say what it did
}

// How each change is put on the bar, in the question and in the outcome. n: "3 orders".
const words: Record<
  OrderStatus,
  { title: (n: string) => string; done: (n: string) => string; hint: string }
> = {
  New: {
    title: n => `Move ${n} back to New?`,
    done: n => `${n} moved back to New.`,
    hint: 'For example: picked by mistake',
  },
  Picking: {
    title: n => `Start picking ${n}?`,
    done: n => `Picking started for ${n}.`,
    hint: 'For example: morning pick list',
  },
  Shipped: {
    title: n => `Mark ${n} as shipped?`,
    done: n => `${n} marked as shipped.`,
    hint: 'For example: DHL collection at 2pm',
  },
  Delivered: {
    title: n => `Mark ${n} as delivered?`,
    done: n => `${n} marked as delivered.`,
    hint: 'For example: signed for at reception',
  },
  Cancelled: {
    title: n => `Cancel ${n}?`,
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

// The order list's selection bar, shown on the command bar while orders are ticked: what's selected (with
// a button to clear it, and one to select every matching order), then a status change for them. Every
// change is always there, greyed out when none of the selected orders can make it, with a count when only
// some can. Every bulk change asks first: it can't be undone, and it reaches orders out of sight on other
// pages. It's sent MAX_BULK_ORDERS at a time, with progress.
export function BulkStatusCommands({
  orders,
  elsewhere,
  matching,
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
    c => barStatuses.includes(c.to) || c.applies.length > 0,
  );
  const tooMany = orders.length > MAX_MATCHING;
  const noneCanChange = changes.every(c => c.applies.length === 0);
  const allMatching = matching !== undefined && orders.length === matching && matching > 1;
  // More orders match than are selected: how many, to offer selecting them all.
  const moreMatching = matching !== undefined && matching > orders.length ? matching : null;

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

  // What a change's tooltip says: who it applies to (the count on it, when only some), or why it's greyed out.
  function tip(to: OrderStatus, applies: number) {
    const n = orders.length;
    if (tooMany) return `Select up to ${formatCount(MAX_MATCHING)} orders to change at a time`;
    if (n === 1) return `The selected order ${applies ? 'can' : 'can’t'} ${cantPhrase[to]}`;
    if (applies === 0) return `None of the ${formatCount(n)} selected orders can ${cantPhrase[to]}`;
    if (applies < n) return `${formatCount(applies)} of the ${formatCount(n)} selected orders can ${cantPhrase[to]}`;
    return `All ${formatCount(n)} selected orders can ${cantPhrase[to]}`;
  }

  const asked = changes.find(c => c.to === asking);
  const onPage = orders.length - elsewhere;
  const note = 'px-2 text-sm whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={onClear}
        disabled={busy || selectingAll}
        aria-label="Clear selection"
        title="Clear selection"
        className={selectionButton}
      >
        <XIcon className={cn(commandIcon, 'text-orange-700 dark:text-orange-300')} />
      </button>

      {/* How many are selected. Those on other pages are said on a wide bar; on a narrower one, in the
          tooltip (and always to screen readers). */}
      <span
        title={elsewhere > 0 ? `${formatCount(onPage)} on this page, ${formatCount(elsewhere)} on other pages` : undefined}
        className="pr-2 text-sm font-semibold whitespace-nowrap text-orange-900 tabular-nums dark:text-orange-100"
      >
        {allMatching ? `All ${formatCount(orders.length)} selected` : `${formatCount(orders.length)} selected`}
        {elsewhere > 0 && (
          <>
            <span aria-hidden className="hidden font-normal text-orange-800/80 @7xl:inline dark:text-orange-200/70">
              {' '}({formatCount(elsewhere)} on other pages)
            </span>
            <span className="sr-only">, {formatCount(elsewhere)} of them on other pages</span>
          </>
        )}
      </span>

      {/* Every order the filters match, on every page: up to MAX_MATCHING, which a change can take at once. */}
      {moreMatching !== null && (
        <button
          type="button"
          onClick={selectAll}
          disabled={selectingAll || busy || moreMatching > MAX_MATCHING}
          aria-label={`Select all ${formatCountOf(moreMatching, 'matching order', 'matching orders')}`}
          title={
            moreMatching > MAX_MATCHING
              ? `Narrow the filters to ${formatCount(MAX_MATCHING)} or fewer to select them all`
              : `Select all ${formatCount(moreMatching)} orders that match the filters, on every page`
          }
          className={cn(
            selectionButton,
            'text-blue-700 enabled:hover:text-blue-800 dark:text-blue-300 dark:enabled:hover:text-blue-200',
          )}
        >
          {selectingAll ? 'Selecting…' : `Select all ${formatCount(moreMatching)}`}
        </button>
      )}

      <CommandDivider className={selectionDivider} />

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
              className={selectionButton}
            >
              <Icon
                className={cn(
                  commandIcon,
                  to === 'Cancelled' ? 'text-red-600 dark:text-red-400' : 'text-orange-600 dark:text-orange-400',
                )}
              />
              {to !== 'Cancelled' ? actionLabel[to] : orders.length === 1 ? 'Cancel order' : 'Cancel orders'}
              {/* When only some selected orders can make this change: how many (the tooltip says of how many). */}
              {partial && (
                <span className="rounded-full bg-orange-200/70 px-1.5 text-xs font-semibold text-orange-900 tabular-nums dark:bg-orange-500/25 dark:text-orange-100">
                  <span className="sr-only">for </span>
                  {formatCount(applies.length)}
                  <span className="sr-only"> of them</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Why every change is greyed out. Each change's tooltip says it too. */}
      {tooMany ? (
        <span className={cn(note, 'text-red-700 dark:text-red-300')}>
          Up to {formatCount(MAX_MATCHING)} orders can change at a time
        </span>
      ) : (
        noneCanChange && (
          <span className={cn(note, 'text-orange-900/80 dark:text-orange-100/70')}>
            {orders.length === 1 ? 'Its status is final' : 'Their statuses are final'}
          </span>
        )
      )}
      {selectAllError && (
        <span role="alert" className={cn(note, 'text-red-700 dark:text-red-300')}>
          Couldn’t select them all: {selectAllError}
        </span>
      )}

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
          {formatCount(skipping)} other selected {skipping === 1 ? 'order' : 'orders'} can’t {cantPhrase[to]}, so{' '}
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
