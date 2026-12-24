import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { ApiError } from '../api/http';
import type { CustomerRow, OrderDetail, OrderLine, OrderSummary, PagedResult } from '../api/types';
import { CommandBar } from '../components/CommandBar';
import { CopyButton } from '../components/CopyButton';
import { ErrorPanel } from '../components/ErrorPanel';
import { Field, FieldSection, FieldTable, Missing } from '../components/FieldTable';
import { PencilIcon, PlusIcon, TrashIcon } from '../components/icons';
import { AddLineDialog, ChangeLineDialog, RemoveLineDialog } from '../components/LineDialogs';
import { OrderLog } from '../components/OrderLog';
import { OrderStatusActions } from '../components/OrderStatusActions';
import { OrderStatusBadge, OrderStatusChip } from '../components/OrderStatusBadge';
import { OrderTimeline } from '../components/OrderTimeline';
import { Breadcrumb, type Crumb } from '../components/Breadcrumb';
import { ShippingInfo } from '../components/ShippingInfo';
import { TabbedCard, TabToolbar } from '../components/Tabs';
import { crumbsAbove, readBackTo } from '../hooks/useBackTo';
import { useCustomer } from '../hooks/useCustomers';
import { useCustomerOrders, useOrder } from '../hooks/useOrders';
import { tableHead } from '../lib/cards';
import { cn } from '../lib/cn';
import { formatAgo, formatCount, formatCountOf, formatDate, formatDateTime, formatMoney } from '../lib/format';
import { customerOrdersPath, orderPath, parseOrderId, productItemsPath } from '../lib/paths';
import { saveButton } from '../lib/statusActions';

const link = 'text-blue-600 hover:underline dark:text-blue-400';
const muted = 'text-gray-500 dark:text-gray-400';

// How many of the customer's other orders the Related orders tab lists.
const OTHER_ORDERS = 10;

// The page's two sets of tabs. The tab showing in each is in the address (?info=related, ?tab=log), so a
// copied link or a refresh opens them again; with none, each set's first tab.
type InfoTab = 'order' | 'related';
type DetailTab = 'lines' | 'log' | 'timeline';
const readInfoTab = (value: string | null): InfoTab => (value === 'related' ? value : 'order');
const readDetailTab = (value: string | null): DetailTab => (value === 'log' || value === 'timeline' ? value : 'lines');

// One order, in two tabbed cards. The first: its information (the customer, a summary, where it's going)
// as tables side by side, and the customer's other orders. The second: its lines, its log of changes and
// the timeline of its statuses. Its status changes are on the command bar, where the order list has them.
export function OrderDetailPage() {
  const { id: idParam } = useParams();
  const id = parseOrderId(idParam);
  const { state } = useLocation();
  const back = readBackTo(state);
  const { data, error, loading, reload, setData } = useOrder(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const infoTab = readInfoTab(searchParams.get('info'));
  const detailTab = readDetailTab(searchParams.get('tab'));

  // A tab chosen goes in place of the address's, so Back leaves the order rather than stepping through its
  // tabs. The link state goes with it: it's how the breadcrumb knows the list the order was opened from.
  function choose(key: 'info' | 'tab', value: string, first: string) {
    setSearchParams(
      prev => {
        const params = new URLSearchParams(prev);
        if (value === first) params.delete(key);
        else params.set(key, value);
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
    // The list it was opened from, with its filters and page; opened any other way, the order list.
    ...crumbsAbove(back),
    { label: id === null ? 'Order' : `Order ${id}` },
  ];

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">{crumbs.at(-1)?.label}</h1>
      {/* As on the lists: where it is on top (with the order's status on the right), the commands under it. */}
      <CommandBar
        inline
        heading={
          <>
            <Breadcrumb crumbs={crumbs} />
            {order && (
              <div className="ml-auto flex items-center pl-4">
                <OrderStatusChip status={order.status} />
              </div>
            )}
          </>
        }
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

      {notFound ? (
        <p className={muted}>There’s no order {idParam}. Check the number in the address, or go back to the list.</p>
      ) : error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : !order ? (
        <p className={muted}>Loading order…</p>
      ) : (
        <div className="mt-1 flex flex-col gap-4">
          <TabbedCard
            label="Order"
            tabs={[
              { id: 'order', label: 'Order information' },
              {
                id: 'related',
                label: 'Related orders',
                // The customer's orders but this one.
                count: customerOrders.data ? Math.max(customerOrders.data.totalCount - 1, 0) : undefined,
              },
            ]}
            selected={infoTab}
            onSelect={tab => choose('info', tab, 'order')}
          >
            {infoTab === 'order' ? (
              // Side by side when there's room, each as tall as the tallest; one under another when not.
              <div className="grid divide-y divide-gray-200 @4xl:grid-cols-3 @4xl:divide-x @4xl:divide-y-0 dark:divide-gray-800">
                <CustomerInfo
                  order={order}
                  // Only once it's this order's customer: moving to another customer's order, the last
                  // one's details stay in `customer` until theirs come.
                  customer={customer.data?.id === order.customerId ? customer.data : undefined}
                  failed={!!customer.error}
                />
                <SummaryInfo order={order} />
                {/* Keyed by order: a form left open doesn't follow you to another order. */}
                <ShippingInfo key={order.id} order={order} onChanged={setData} onStale={reload} />
              </div>
            ) : (
              <RelatedOrders order={order} orders={customerOrders.data} failed={!!customerOrders.error} linkState={state} />
            )}
          </TabbedCard>

          <TabbedCard
            label="Order details"
            tabs={[
              { id: 'lines', label: 'Line items', count: order.lines.length },
              { id: 'log', label: 'Log', count: 1 + order.history.length + order.edits.length },
              { id: 'timeline', label: 'Timeline' },
            ]}
            selected={detailTab}
            onSelect={tab => choose('tab', tab, 'lines')}
          >
            {detailTab === 'lines' ? (
              <LineItems
                key={order.id}
                order={order}
                onChanged={changed => {
                  setData(changed);
                  customer.reload();   // their units bought and revenue have grown
                }}
                onStale={reload}
              />
            ) : detailTab === 'log' ? (
              <>
                <TabToolbar>
                  <p className={muted}>
                    {formatCountOf(1 + order.history.length + order.edits.length, 'entry', 'entries')}, newest first.
                  </p>
                </TabToolbar>
                <OrderLog order={order} />
              </>
            ) : (
              <OrderTimeline order={order} />
            )}
          </TabbedCard>
        </div>
      )}
    </div>
  );
}

// Why the order's lines can't change, for the toolbar.
function linesLocked(order: OrderDetail) {
  return order.status === 'Cancelled'
    ? 'Lines can’t change on a cancelled order.'
    : 'Lines can’t change: this order has shipped.';
}

// Which modal the line items have open, and for which line.
type LineDialog = { kind: 'add' } | { kind: 'change'; line: OrderLine } | { kind: 'remove'; line: OrderLine };

interface LineItemsProps {
  order: OrderDetail;
  onChanged: (order: OrderDetail) => void;   // a line was added, changed or removed: the order as the API has it now
  onStale: () => void;                       // the order changed meanwhile: fetch it again
}

// The order's lines, with a toolbar above them: Add line item, and on each line Change quantity and
// Remove, each opening a modal. Until the order ships: then the button stays, greyed out, with the reason
// beside it, and the lines' buttons go.
function LineItems({ order, onChanged, onStale }: LineItemsProps) {
  const [dialog, setDialog] = useState<LineDialog | null>(null);
  const [problem, setProblem] = useState<string | null>(null);   // why the last change failed, once its modal has gone

  function open(next: LineDialog) {
    setProblem(null);
    setDialog(next);
  }
  const dialogProps = {
    order,
    onSaved: (changed: OrderDetail) => {
      setDialog(null);
      onChanged(changed);
    },
    // Someone changed the order (shipped it, removed the line) while the modal was open: close it, say
    // why, and show the order as it is now.
    onStale: (message: string) => {
      setDialog(null);
      setProblem(message);
      onStale();
    },
    onClose: () => setDialog(null),
  };

  return (
    <>
      <TabToolbar>
        {problem ? (
          <p role="alert" className="text-red-700 dark:text-red-300">
            {problem}
          </p>
        ) : (
          <p className={muted}>
            {order.canEditLines ? 'Lines can be added, changed or removed until the order ships.' : linesLocked(order)}
          </p>
        )}
        <button
          type="button"
          disabled={!order.canEditLines}
          title={order.canEditLines ? 'Add a product to this order' : linesLocked(order)}
          onClick={() => open({ kind: 'add' })}
          className={cn(saveButton, 'inline-flex items-center gap-1.5')}
        >
          <PlusIcon className="size-4" aria-hidden />
          Add line item
        </button>
      </TabToolbar>
      <LinesTable
        order={order}
        onChange={order.canEditLines ? line => open({ kind: 'change', line }) : undefined}
        onRemove={order.canEditLines ? line => open({ kind: 'remove', line }) : undefined}
      />

      {dialog?.kind === 'add' && <AddLineDialog {...dialogProps} />}
      {dialog?.kind === 'change' && <ChangeLineDialog {...dialogProps} line={dialog.line} />}
      {dialog?.kind === 'remove' && <RemoveLineDialog {...dialogProps} line={dialog.line} />}
    </>
  );
}

const lineButton =
  'inline-flex size-7 items-center justify-center rounded-md text-gray-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-400';

interface LinesTableProps {
  order: OrderDetail;
  // Given while the lines can change: each line gets a button for each.
  onChange?: (line: OrderLine) => void;
  onRemove?: (line: OrderLine) => void;
}

// What was ordered: each product (a link to every order line for it), its SKU for picking, and the
// quantities and prices, with the units and total at the foot. While the lines can change, each ends
// with Change quantity and Remove (not on the only line: an order needs one).
function LinesTable({ order, onChange, onRemove }: LinesTableProps) {
  const units = order.lines.reduce((n, l) => n + l.quantity, 0);
  const editable = !!(onChange && onRemove);
  const onlyLine = order.lines.length === 1;
  return (
    <table className="min-w-full text-sm">
      <thead className={tableHead}>
        <tr>
          <th className="px-4 py-2 font-medium">Product</th>
          <th className="px-4 py-2 font-medium">SKU</th>
          <th className="px-4 py-2 text-right font-medium">Qty</th>
          <th className="px-4 py-2 text-right font-medium">Unit price</th>
          <th className="px-4 py-2 text-right font-medium">Line total</th>
          {editable && (
            <th className="w-px py-2 pr-3 pl-2">
              <span className="sr-only">Change or remove</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
        {order.lines.length === 0 ? (
          <tr>
            <td colSpan={editable ? 6 : 5} className={cn('px-4 py-6 text-center', muted)}>
              This order has no lines.
            </td>
          </tr>
        ) : (
          order.lines.map(line => (
            <tr key={line.id} className="group">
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
              {editable && (
                <td className="py-1 pr-3 pl-2">
                  <div className="flex justify-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => onChange?.(line)}
                      aria-label={`Change quantity of ${line.product}`}
                      title="Change quantity"
                      className={cn(lineButton, 'hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-gray-100')}
                    >
                      <PencilIcon className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove?.(line)}
                      disabled={onlyLine}
                      aria-label={`Remove ${line.product}`}
                      title={onlyLine ? 'An order needs at least one line. To drop it, cancel the order.' : 'Remove line'}
                      className={cn(lineButton, 'enabled:hover:bg-red-50 enabled:hover:text-red-700 dark:enabled:hover:bg-red-500/15 dark:enabled:hover:text-red-300')}
                    >
                      <TrashIcon className="size-4" />
                    </button>
                  </div>
                </td>
              )}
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
          {editable && <td />}
        </tr>
      </tfoot>
    </table>
  );
}

interface RelatedOrdersProps {
  order: OrderDetail;
  orders: PagedResult<OrderSummary> | null | undefined;   // the customer's latest orders, this one among them
  failed: boolean;
  linkState: unknown;   // passed on, so an order opened from here goes back to the same list
}

// The customer's latest orders besides this one, as a table, with a link to all of them on the order list.
function RelatedOrders({ order, orders, failed, linkState }: RelatedOrdersProps) {
  const others = orders?.items.filter(o => o.id !== order.id).slice(0, OTHER_ORDERS);
  const otherCount = orders ? Math.max(orders.totalCount - 1, 0) : 0;
  return (
    <>
      <TabToolbar>
        <p className={muted}>
          {!others
            ? failed
              ? 'Couldn’t load their other orders: try Refresh.'
              : 'Loading…'
            : others.length === 0
              ? `This is ${order.customer}’s only order.`
              : otherCount > others.length
                ? `${order.customer}’s latest ${others.length} other orders, of ${formatCount(otherCount)}, newest first.`
                : `${order.customer}’s other orders, newest first.`}
        </p>
        {orders && orders.totalCount > 1 && (
          <Link to={customerOrdersPath(order.customerId, {})} className={link}>
            All {formatCountOf(orders.totalCount, 'order', 'orders')} on the order list
          </Link>
        )}
      </TabToolbar>
      {others && others.length > 0 && (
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
    </>
  );
}

// The order at a glance: when it was placed, when its status last changed, how much is in it.
function SummaryInfo({ order }: { order: OrderDetail }) {
  const units = order.lines.reduce((n, l) => n + l.quantity, 0);
  const last = order.history.at(-1);
  // The last recorded change, if it's the one that led to the status now; a status reached before
  // history was kept has no date.
  const changedAt = last?.to === order.status ? last.changedAt : undefined;
  return (
    <FieldSection title="Summary">
      <FieldTable>
        <Field label="Placed" sub={formatAgo(order.placedAt)}>
          {formatDateTime(order.placedAt)}
        </Field>
        {order.status !== 'New' && (
          <Field label={`${order.status} since`} sub={changedAt && formatAgo(changedAt)}>
            {changedAt ? formatDateTime(changedAt) : <Missing>Not recorded</Missing>}
          </Field>
        )}
        <Field label="Lines">{formatCount(order.lines.length)}</Field>
        <Field label="Units">{formatCount(units)}</Field>
        <Field label="Total">{formatMoney(order.total)}</Field>
        {order.note && <Field label="Note">{order.note}</Field>}
      </FieldTable>
    </FieldSection>
  );
}

// Who placed the order, how to reach them, and what they've ordered in all (the customer list's figures).
function CustomerInfo({ order, customer, failed }: { order: OrderDetail; customer: CustomerRow | undefined; failed: boolean }) {
  return (
    <FieldSection
      title="Customer"
      aside={
        <Link to={customerOrdersPath(order.customerId, {})} className={cn(link, 'text-sm')}>
          Their orders
        </Link>
      }
    >
      <FieldTable>
        <Field label="Name">{order.customer}</Field>
        {!customer ? (
          <Field label="Details">
            <Missing>{failed ? 'Couldn’t load their details: try Refresh.' : 'Loading…'}</Missing>
          </Field>
        ) : (
          <>
            <Contact label="Email" value={customer.email} href={customer.email && `mailto:${customer.email}`} />
            <Contact label="Phone" value={customer.phone} href={customer.phone && `tel:${customer.phone}`} />
            <Field label="Orders">{formatCount(customer.orders)}</Field>
            <Field label="Units bought">{formatCount(customer.units)}</Field>
            <Field label="Revenue">{formatMoney(customer.revenue)}</Field>
            {customer.lastOrderedAt && (
              <Field label="Last order" sub={formatAgo(customer.lastOrderedAt)}>
                {formatDate(customer.lastOrderedAt)}
              </Field>
            )}
          </>
        )}
      </FieldTable>
    </FieldSection>
  );
}

// A way to reach the customer: a link that starts an email or a call, with a copy button.
function Contact({ label, value, href }: { label: string; value: string | null; href: string | null }) {
  return (
    <Field label={label} actions={value && <CopyButton value={value} label={label.toLowerCase()} />}>
      {value && href ? (
        <a href={href} title={value} className={cn(link, 'block truncate font-normal')}>
          {value}
        </a>
      ) : (
        <Missing>Not given</Missing>
      )}
    </Field>
  );
}
