import type { ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { ApiError } from '../api/http';
import type { CustomerRow, OrderDetail, OrderSummary, PagedResult } from '../api/types';
import { CommandBar } from '../components/CommandBar';
import { CopyButton } from '../components/CopyButton';
import { ErrorPanel } from '../components/ErrorPanel';
import { OrderLog } from '../components/OrderLog';
import { OrderStatusActions } from '../components/OrderStatusActions';
import { OrderStatusBadge, OrderStatusChip } from '../components/OrderStatusBadge';
import { OrderTimeline } from '../components/OrderTimeline';
import { PageTitle, type Crumb } from '../components/PageTitle';
import { ShippingCard } from '../components/ShippingCard';
import { TabbedCard } from '../components/Tabs';
import { readBackTo } from '../hooks/useBackTo';
import { useCustomer } from '../hooks/useCustomers';
import { useCustomerOrders, useOrder } from '../hooks/useOrders';
import { card, cardHeading, tableHead } from '../lib/cards';
import { cn } from '../lib/cn';
import { formatAgo, formatCount, formatCountOf, formatDate, formatDateTime, formatMoney } from '../lib/format';
import { customerOrdersPath, orderPath, parseOrderId, productItemsPath } from '../lib/paths';

const link = 'text-blue-600 hover:underline dark:text-blue-400';
const muted = 'text-gray-500 dark:text-gray-400';

// How many of the customer's other orders the page lists.
const OTHER_ORDERS = 5;

// The tabs under the order's boxes. The one showing is in the address (?tab=log), so a copied link or a
// refresh opens it again; with none, the line items.
type DetailTab = 'lines' | 'log' | 'timeline';
const readTab = (value: string | null): DetailTab => (value === 'log' || value === 'timeline' ? value : 'lines');

// One order: who it's for, a summary and where it's going (shipping) in three boxes along the top; the
// customer's other orders under them; then tabs with its lines, its log of changes and the timeline of its
// statuses. Its status changes are on the command bar, where the order list has them.
export function OrderDetailPage() {
  const { id: idParam } = useParams();
  const id = parseOrderId(idParam);
  const { state } = useLocation();
  const back = readBackTo(state);
  const { data, error, loading, reload, setData } = useOrder(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = readTab(searchParams.get('tab'));

  // In place of the address's tab, so Back leaves the order rather than stepping through its tabs. The
  // link state goes with it: it's how the breadcrumb knows the list the order was opened from.
  function selectTab(next: DetailTab) {
    setSearchParams(
      prev => {
        const params = new URLSearchParams(prev);
        if (next === 'lines') params.delete('tab');
        else params.set('tab', next);
        return params;
      },
      { replace: true, state },
    );
  }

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

      <PageTitle crumbs={crumbs} aside={order && <OrderStatusChip status={order.status} />} />

      {notFound ? (
        <p className={muted}>There’s no order {idParam}. Check the number in the address, or go back to the list.</p>
      ) : error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : !order ? (
        <p className={muted}>Loading order…</p>
      ) : (
        <div className="@container mt-1 flex flex-col gap-4">
          {/* Three across on a wide page, the boxes in a row as tall as the tallest; two, then one, as it narrows. */}
          <div className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
            <CustomerCard
              order={order}
              // Only once it's this order's customer: moving to another customer's order, the last one's
              // details stay in `customer` until theirs come.
              customer={customer.data?.id === order.customerId ? customer.data : undefined}
              failed={!!customer.error}
            />
            <SummaryCard order={order} />
            <ShippingCard order={order} onChanged={setData} onStale={reload} />
          </div>

          <OtherOrdersCard
            order={order}
            orders={customerOrders.data}
            failed={!!customerOrders.error}
            linkState={state}
          />

          <TabbedCard
            label="Order details"
            tabs={[
              { id: 'lines', label: 'Line items', count: order.lines.length },
              { id: 'log', label: 'Log', count: 1 + order.history.length + order.edits.length },
              { id: 'timeline', label: 'Timeline' },
            ]}
            selected={tab}
            onSelect={selectTab}
          >
            {tab === 'lines' ? (
              <LinesTable order={order} />
            ) : tab === 'log' ? (
              <OrderLog order={order} />
            ) : (
              <OrderTimeline order={order} />
            )}
          </TabbedCard>
        </div>
      )}
    </div>
  );
}

// What was ordered: each product (a link to every order line for it), its SKU for picking, and the
// quantities and prices, with the units and total at the foot.
function LinesTable({ order }: { order: OrderDetail }) {
  const units = order.lines.reduce((n, l) => n + l.quantity, 0);
  return (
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
