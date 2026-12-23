import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../api/http';
import type { CustomerRow, OrderDetail, OrderStatus, OrderSummary, PagedResult } from '../api/types';
import { CommandBar } from '../components/CommandBar';
import { CopyButton } from '../components/CopyButton';
import { ErrorPanel } from '../components/ErrorPanel';
import { OrderStatusActions } from '../components/OrderStatusActions';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderTimeline, type TimelineEvent } from '../components/OrderTimeline';
import { PageTitle, type Crumb } from '../components/PageTitle';
import { readBackTo } from '../hooks/useBackTo';
import { useCustomer } from '../hooks/useCustomers';
import { useCustomerOrders, useOrder } from '../hooks/useOrders';
import { cn } from '../lib/cn';
import { formatAgo, formatCount, formatCountOf, formatDate, formatDateTime, formatMoney } from '../lib/format';
import { customerOrdersPath, orderPath, parseOrderId, productItemsPath } from '../lib/paths';

// The white (dark: near-black) box each section sits in, and a section's heading across its top.
const card = 'rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900';
const cardHeading = 'flex items-center justify-between gap-4 border-b border-gray-200 px-4 py-3 dark:border-gray-800';
const tableHead =
  'bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400';
const link = 'text-blue-600 hover:underline dark:text-blue-400';
const muted = 'text-gray-500 dark:text-gray-400';

// How many of the customer's other orders the page lists.
const OTHER_ORDERS = 5;

// One order: its lines, the customer and their other orders, a summary and the status timeline. Its
// status changes are on the command bar, where the order list has them.
export function OrderDetailPage() {
  const { id: idParam } = useParams();
  const id = parseOrderId(idParam);
  const { state } = useLocation();
  const back = readBackTo(state);
  const { data, error, loading, reload, setData } = useOrder(id);

  // Moving from one order to another: don't show the previous order's data. Fetching the same order
  // again (after someone else changed its status) keeps it on screen until the new copy comes.
  const order = data && data.id === id ? data : undefined;
  // From `data`, not `order`: moving to another of the customer's orders doesn't fetch them again.
  const customer = useCustomer(data?.customerId);
  // One more than are listed: this order is among them.
  const customerOrders = useCustomerOrders(data?.customerId, OTHER_ORDERS + 1);

  const notFound = id === null || (error instanceof ApiError && error.status === 404);

  const crumbs: Crumb[] = [
    { label: 'Orders' },
    // The list the order was opened from, with its filters and page (see useBackTo); opened any other
    // way (a typed or shared link), the order list.
    { label: back?.label ?? 'List', to: back?.path ?? '/orders' },
    { label: id === null ? 'Order' : `Order ${id}` },
  ];

  return (
    <div className="flex flex-col gap-3">
      <CommandBar
        onRefresh={() => {
          reload();
          customer.reload();
          customerOrders.reload();
        }}
        refreshing={loading || customer.loading || customerOrders.loading}
        className="mb-1"
      >
        {order && (
          <OrderStatusActions
            order={order}
            onChanged={changed => {
              setData(changed);
              customerOrders.reload();   // it's among them, with its old status
            }}
            onStale={reload}
          />
        )}
      </CommandBar>

      <PageTitle crumbs={crumbs}>{order && <OrderStatusBadge status={order.status} />}</PageTitle>

      {notFound ? (
        <p className={muted}>There’s no order {idParam}. Check the number in the address, or go back to the list.</p>
      ) : error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : !order ? (
        <p className={muted}>Loading order…</p>
      ) : (
        <div className="mt-1 grid items-start gap-4 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
            <LinesCard order={order} />
            <OtherOrdersCard
              order={order}
              orders={customerOrders.data}
              failed={!!customerOrders.error}
              linkState={state}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <SummaryCard order={order} />
            <CustomerCard
              order={order}
              // Only once it's this order's customer: moving to another customer's order, the last one's
              // details stay in `customer` until theirs come.
              customer={customer.data?.id === order.customerId ? customer.data : undefined}
              failed={!!customer.error}
            />
            <section className={card}>
              <h2 className={cn(cardHeading, 'font-medium')}>Timeline</h2>
              <div className="p-4">
                <OrderTimeline events={timelineEvents(order)} />
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

// What was ordered: each product (a link to every order line for it), its SKU for picking, and the
// quantities and prices, with the units and total at the foot.
function LinesCard({ order }: { order: OrderDetail }) {
  const units = order.lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <section className={cn(card, 'overflow-x-auto')}>
      <h2 className={cn(cardHeading, 'font-medium')}>Lines</h2>
      <table className="min-w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className="px-4 py-2 font-medium">Product</th>
            <th className="px-4 py-2 font-medium">SKU</th>
            <th className="px-4 py-2 text-right font-medium">Qty</th>
            <th className="px-4 py-2 text-right font-medium">Unit price</th>
            <th className="px-4 py-2 text-right font-medium">Line total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {order.lines.length === 0 ? (
            <tr>
              <td colSpan={5} className={cn('px-4 py-6 text-center', muted)}>
                This order has no lines.
              </td>
            </tr>
          ) : (
            order.lines.map((line, i) => (
              // The API sends no line id yet, so position is the key here (the list never re-orders).
              <tr key={i} className="group">
                <td className="px-4 py-2">
                  <Link to={productItemsPath(line.productId, {})} title={`Every order line for ${line.product}`} className={link}>
                    {line.product}
                  </Link>
                </td>
                <td className={cn('px-4 py-2 font-mono text-xs', muted)}>
                  <span className="inline-flex items-center gap-1">
                    {line.sku}
                    <CopyButton value={line.sku} label="SKU" className="opacity-0 group-hover:opacity-100 focus:opacity-100" />
                  </span>
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{formatCount(line.quantity)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.unitPrice)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.quantity * line.unitPrice)}</td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot className="border-t border-gray-200 font-medium dark:border-gray-800">
          <tr>
            <td colSpan={2} className="px-4 py-3">
              Total
            </td>
            <td className="px-4 py-3 text-right tabular-nums" title="Units">
              {formatCount(units)}
            </td>
            <td />
            <td className="px-4 py-3 text-right tabular-nums">{formatMoney(order.total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

interface OtherOrdersCardProps {
  order: OrderDetail;
  orders: PagedResult<OrderSummary> | null | undefined;   // the customer's latest orders, this one among them
  failed: boolean;
  linkState: unknown;   // passed on, so an order opened from here goes back to the same list
}

// The customer's latest orders besides this one, with a link to all of them on the order list.
function OtherOrdersCard({ order, orders, failed, linkState }: OtherOrdersCardProps) {
  const others = orders?.items.filter(o => o.id !== order.id).slice(0, OTHER_ORDERS);
  return (
    <section className={cn(card, 'overflow-x-auto')}>
      <div className={cardHeading}>
        <h2 className="font-medium">Other orders from {order.customer}</h2>
        {orders && orders.totalCount > 1 && (
          <Link to={customerOrdersPath(order.customerId, {})} className={cn(link, 'text-sm')}>
            See all {formatCountOf(orders.totalCount, 'order', 'orders')}
          </Link>
        )}
      </div>
      {!others ? (
        <p className={cn('px-4 py-4 text-sm', muted)}>
          {failed ? 'Couldn’t load their other orders: try Refresh.' : 'Loading…'}
        </p>
      ) : others.length === 0 ? (
        <p className={cn('px-4 py-4 text-sm', muted)}>This is their only order.</p>
      ) : (
        <table className="min-w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className="px-4 py-2 font-medium">Order</th>
              <th className="px-4 py-2 font-medium">Placed</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 text-right font-medium">Lines</th>
              <th className="px-4 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {others.map(o => (
              <tr key={o.id}>
                <td className="px-4 py-2">
                  <Link to={orderPath(o.id)} state={linkState} className={cn(link, 'font-medium')}>
                    {o.id}
                  </Link>
                </td>
                <td className="px-4 py-2">{formatDate(o.placedAt)}</td>
                <td className="px-4 py-2">
                  <OrderStatusBadge status={o.status} />
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{formatCount(o.lineCount)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMoney(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// The order at a glance: when it was placed, when its status last changed, how much is in it.
function SummaryCard({ order }: { order: OrderDetail }) {
  const units = order.lines.reduce((n, l) => n + l.quantity, 0);
  const last = order.history.at(-1);
  // The last recorded change, if it's the one that led to the status now; a status reached before
  // history was kept has no date.
  const changedAt = last?.to === order.status ? last.changedAt : undefined;
  return (
    <section className={card}>
      <h2 className={cn(cardHeading, 'font-medium')}>Summary</h2>
      <dl className="space-y-2 p-4 text-sm">
        <Row label="Placed" value={formatDateTime(order.placedAt)} sub={formatAgo(order.placedAt)} />
        {order.status !== 'New' && (
          <Row
            label={`${order.status} since`}
            value={changedAt ? formatDateTime(changedAt) : 'Not recorded'}
            sub={changedAt && formatAgo(changedAt)}
          />
        )}
        <Row label="Lines" value={formatCount(order.lines.length)} />
        <Row label="Units" value={formatCount(units)} />
        <Row label="Total" value={formatMoney(order.total)} />
        {order.note && <Row label="Note" value={order.note} />}
      </dl>
    </section>
  );
}

// Who placed the order, how to reach them, and what they've ordered in all (the customer list's figures).
function CustomerCard({ order, customer, failed }: { order: OrderDetail; customer: CustomerRow | undefined; failed: boolean }) {
  return (
    <section className={card}>
      <div className={cardHeading}>
        <h2 className="font-medium">Customer</h2>
        <Link to={customerOrdersPath(order.customerId, {})} className={cn(link, 'text-sm')}>
          Their orders
        </Link>
      </div>
      <div className="space-y-3 p-4 text-sm">
        <p className="font-medium">{order.customer}</p>
        {!customer ? (
          <p className={muted}>{failed ? 'Couldn’t load their details: try Refresh.' : 'Loading…'}</p>
        ) : (
          <>
            <dl className="space-y-2">
              <Contact label="Email" value={customer.email} href={customer.email && `mailto:${customer.email}`} />
              <Contact label="Phone" value={customer.phone} href={customer.phone && `tel:${customer.phone}`} />
            </dl>
            <dl className="space-y-2 border-t border-gray-200 pt-3 dark:border-gray-800">
              <Row label="Orders" value={formatCount(customer.orders)} />
              <Row label="Units bought" value={formatCount(customer.units)} />
              <Row label="Revenue" value={formatMoney(customer.revenue)} />
              {customer.lastOrderedAt && (
                <Row label="Last order" value={formatDate(customer.lastOrderedAt)} sub={formatAgo(customer.lastOrderedAt)} />
              )}
            </dl>
          </>
        )}
      </div>
    </section>
  );
}

// A way to reach the customer: a link that starts an email or a call, with a copy button.
function Contact({ label, value, href }: { label: string; value: string | null; href: string | null }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className={muted}>{label}</dt>
      <dd className="flex min-w-0 items-center gap-1">
        {value && href ? (
          <>
            <a href={href} className={cn(link, 'truncate')}>
              {value}
            </a>
            <CopyButton value={value} label={label.toLowerCase()} />
          </>
        ) : (
          <span className={muted}>Not given</span>
        )}
      </dd>
    </div>
  );
}

function Row({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={muted}>{label}</dt>
      <dd className="text-right">
        <span className="font-medium">{value}</span>
        {sub && <span className={cn('block text-xs', muted)}>{sub}</span>}
      </dd>
    </div>
  );
}

// What the timeline calls each status change.
const changeTitle: Record<OrderStatus, string> = {
  New: 'Moved back to New',
  Picking: 'Picking started',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

// The order's life so far: placed, then each recorded status change with its note. Changes made before
// history was kept aren't recorded, so where the chain breaks (a change from a status the order was never
// recorded reaching, or a status no recorded change led to) the timeline says so, without a time.
function timelineEvents(order: OrderDetail): TimelineEvent[] {
  const events: TimelineEvent[] = [{ id: 'placed', title: 'Order placed', at: order.placedAt }];
  const unrecorded = (status: OrderStatus) =>
    events.push({
      id: `unrecorded-${events.length}`,
      title: changeTitle[status],
      detail: 'Not recorded: this happened before status history was kept.',
      muted: true,
    });

  let status: OrderStatus = 'New';   // every order starts New
  for (const change of order.history) {
    if (change.from !== status) unrecorded(change.from);
    events.push({ id: change.id, title: changeTitle[change.to], at: change.changedAt, detail: change.note ?? undefined });
    status = change.to;
  }
  if (status !== order.status) unrecorded(order.status);
  return events;
}
