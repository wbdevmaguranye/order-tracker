import type { OrderDetail, OrderStatus, OrderStatusChange } from '../api/types';
import { cn } from '../lib/cn';
import { formatAgo, formatDateTime, formatGap } from '../lib/format';
import { statusIcon } from '../lib/statusActions';

// The way every order goes, unless it's cancelled on the way.
const WAY: OrderStatus[] = ['New', 'Picking', 'Shipped', 'Delivered'];

const stepName: Record<OrderStatus, string> = {
  New: 'Placed',
  Picking: 'Picking',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

const muted = 'text-gray-500 dark:text-gray-400';

interface Step {
  status: OrderStatus;
  reached: boolean;
  at?: string;     // when the order got there: missing if it's not there yet, or got there before history was kept
  note?: string;   // the note left with the change
}

// The order's way from being placed to being delivered, a step for each status: the ones it has reached,
// with when and how long after the step before, then the ones still to come. A cancelled order's way
// ends where it was cancelled. A step reached before status history was kept has no time.
export function OrderTimeline({ order }: { order: OrderDetail }) {
  const all = steps(order);
  const current = all.findIndex(s => s.status === order.status);
  const unrecorded = all.some(s => s.reached && !s.at);

  return (
    <div className="px-5 py-6">
      <ol className="grid" style={{ gridTemplateColumns: `repeat(${all.length}, minmax(0, 1fr))` }}>
        {all.map((step, i) => {
          const Icon = statusIcon[step.status];
          const next = all[i + 1];
          const before = all.slice(0, i).findLast(s => s.at)?.at;   // the last earlier step with a time
          return (
            <li key={step.status} aria-current={i === current ? 'step' : undefined}>
              <div className="flex items-center">
                <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', marker(step, i === current))}>
                  <Icon className="size-4" aria-hidden />
                </span>
                {next && (
                  <span
                    aria-hidden
                    className={cn(
                      'mx-3 flex-1',
                      next.reached
                        ? 'h-0.5 rounded-full bg-blue-600 dark:bg-blue-500'
                        : 'border-t-2 border-dashed border-gray-300 dark:border-gray-700',
                    )}
                  />
                )}
              </div>

              <div className="mt-3 pr-6 text-sm">
                <p className={cn('font-medium', step.reached ? 'text-gray-900 dark:text-gray-100' : muted)}>
                  {stepName[step.status]}
                </p>
                {step.at ? (
                  <>
                    <p className="text-gray-700 dark:text-gray-300">{formatDateTime(step.at)}</p>
                    <p className={cn('text-xs', muted)}>
                      {before ? `${formatGap(before, step.at)} later` : formatAgo(step.at)}
                    </p>
                  </>
                ) : (
                  <p className={muted}>{step.reached ? 'Not recorded' : 'Not yet'}</p>
                )}
                {step.note && (
                  <p className="mt-2 line-clamp-3 text-gray-600 dark:text-gray-400" title={step.note}>
                    {step.note}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {unrecorded && (
        <p className={cn('mt-6 text-xs', muted)}>
          A step marked “Not recorded” was reached before status history was kept, so its time isn’t known.
        </p>
      )}
    </div>
  );
}

// Where the order has been and where it's still to go.
function steps(order: OrderDetail): Step[] {
  // When each status was reached, from the recorded changes.
  const changes = new Map<OrderStatus, OrderStatusChange>();
  for (const change of order.history) changes.set(change.to, change);

  // A cancelled order's way stops at the status it was cancelled from: if that wasn't recorded, the
  // furthest one that was, or else New.
  let way = WAY;
  if (order.status === 'Cancelled') {
    const from = changes.get('Cancelled')?.from ?? order.history.findLast(c => c.to !== 'Cancelled')?.to ?? 'New';
    way = [...WAY.slice(0, Math.max(WAY.indexOf(from), 0) + 1), 'Cancelled'];
  }

  const current = way.indexOf(order.status);
  return way.map((status, i) => {
    const reached = i <= current;
    const change = reached ? changes.get(status) : undefined;
    return {
      status,
      reached,
      at: status === 'New' ? order.placedAt : change?.changedAt,
      note: change?.note ?? undefined,
    };
  });
}

// A reached step is filled: blue on the way, green once delivered, red if cancelled. The order's step
// now has a halo. A step still to come is an outline.
function marker(step: Step, isCurrent: boolean) {
  if (!step.reached)
    return 'border-2 border-dashed border-gray-300 bg-white text-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-500';
  const fill =
    step.status === 'Cancelled' ? 'bg-red-600 text-white dark:bg-red-500'
    : step.status === 'Delivered' ? 'bg-green-600 text-white dark:bg-green-500'
    : 'bg-blue-600 text-white dark:bg-blue-500';
  const halo =
    step.status === 'Cancelled' ? 'ring-red-600/20 dark:ring-red-400/25'
    : step.status === 'Delivered' ? 'ring-green-600/20 dark:ring-green-400/25'
    : 'ring-blue-600/20 dark:ring-blue-400/25';
  return cn(fill, isCurrent && cn('ring-4', halo));
}
