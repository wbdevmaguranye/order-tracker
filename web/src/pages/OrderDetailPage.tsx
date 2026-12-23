import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../api/http';
import { ErrorPanel } from '../components/ErrorPanel';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderTimeline, type TimelineEvent } from '../components/OrderTimeline';
import { readBackTo } from '../hooks/useBackTo';
import { useOrder } from '../hooks/useOrders';
import { cn } from '../lib/cn';
import { formatDateTime, formatMoney } from '../lib/format';
import { parseOrderId } from '../lib/paths';

// The white (dark: near-black) box each section sits in.
const card = 'rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900';

export function OrderDetailPage() {
  const { id: idParam } = useParams();
  const id = parseOrderId(idParam);
  const { data: order, error, loading, reload } = useOrder(id);

  const notFound = id === null || (error instanceof ApiError && error.status === 404);

  if (notFound) {
    return (
      <div className="space-y-3">
        <BackLink />
        <p className="text-gray-600 dark:text-gray-400">Order not found.</p>
      </div>
    );
  }

  if (error) return <ErrorPanel message={error.message} onRetry={reload} />;

  // Also covers moving from one order to another: don't show the previous order's data.
  if (loading || !order || order.id !== id) return <p className="text-gray-500 dark:text-gray-400">Loading order…</p>;

  // Until the API records status history (Phase B), the only event we know is when it was placed.
  const events: TimelineEvent[] = [{ id: 'placed', title: 'Order placed', at: order.placedAt }];

  return (
    <div className="space-y-6">
      <BackLink />

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Order {order.id}</h1>
        <OrderStatusBadge status={order.status} />
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={cn(card, 'overflow-x-auto lg:col-span-2')}>
          <h2 className="border-b border-gray-200 px-4 py-3 font-medium dark:border-gray-800">Lines</h2>
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400">
              <tr>
                <th className="px-4 py-2 font-medium">Product</th>
                <th className="px-4 py-2 text-right font-medium">Qty</th>
                <th className="px-4 py-2 text-right font-medium">Unit price</th>
                <th className="px-4 py-2 text-right font-medium">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {order.lines.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-gray-500 dark:text-gray-400">
                    This order has no lines.
                  </td>
                </tr>
              ) : (
                order.lines.map((line, i) => (
                  // The API sends no line id yet, so position is the key here (the list never re-orders).
                  <tr key={i}>
                    <td className="px-4 py-2">{line.product}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{line.quantity}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.unitPrice)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.quantity * line.unitPrice)}</td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="border-t border-gray-200 font-medium dark:border-gray-800">
              <tr>
                <td colSpan={3} className="px-4 py-3 text-right">Total</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(order.total)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <div className="space-y-6">
          <section className={cn(card, 'p-4')}>
            <h2 className="mb-3 font-medium">Summary</h2>
            <dl className="space-y-2 text-sm">
              <SummaryRow label="Customer" value={order.customer} />
              <SummaryRow label="Placed" value={formatDateTime(order.placedAt)} />
              <SummaryRow label="Lines" value={String(order.lines.length)} />
              <SummaryRow label="Total" value={formatMoney(order.total)} />
              {order.note && <SummaryRow label="Note" value={order.note} />}
            </dl>
          </section>

          <section className={cn(card, 'p-4')}>
            <h2 className="mb-4 font-medium">Timeline</h2>
            <OrderTimeline events={events} />
            <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
              Status changes will appear here once the API records them.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

// Back to the list the order was opened from, with its filters and page (see useBackTo); opened any
// other way, to all orders.
function BackLink() {
  const back = readBackTo(useLocation().state);
  return (
    <Link to={back?.path ?? '/orders'} className="text-sm text-yellow-400 hover:underline dark:text-white">
      ← {back?.label ?? 'All orders'}
    </Link>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
