import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import type { OrderSummary } from '../api/types';
import { cn } from '../lib/cn';
import { formatDate, formatMoney } from '../lib/format';
import { orderPath } from '../lib/paths';
import { CopyButton } from './CopyButton';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrdersTableProps {
  orders: OrderSummary[] | undefined;
  loading: boolean; // first load: show placeholder rows
  busy?: boolean;   // a later page or filter is loading: dim the old rows
  selectedId?: number | null;      // the highlighted row
  onSelect?: (id: number) => void; // a row was clicked once
  firstRowNumber?: number;         // the # of the first row: numbering carries on across pages
  footer?: ReactNode;              // under the rows, outside the scrolling: the totals
  className?: string;
}

const columnCount = 7;

// The table's colours, each with its light and dark value, kept together so they are easy to adjust.
const colors = {
  // Grid lines between rows and columns, and above the footer: --grid, a see-through grey so the lines
  // look the same on white and on shaded rows.
  grid: '[--grid:color-mix(in_oklab,var(--color-gray-200)_70%,transparent)] dark:[--grid:color-mix(in_oklab,var(--color-gray-700)_45%,transparent)]',
  // Every other row is shaded; the row under the pointer a little more.
  row: 'even:bg-gray-50 hover:bg-gray-100 dark:even:bg-gray-800/40 dark:hover:bg-gray-800/80',
  // The selected row, in the brand orange. In dark mode the tint stays light and the outline carries the
  // orange: a stronger orange tint on the dark blue background turns brown.
  selected:
    'bg-orange-50 outline -outline-offset-1 outline-orange-300 dark:bg-orange-500/10 dark:outline-orange-500/80',
};

// The header's lines and every column line are inset shadows, not borders: with collapsed table borders
// a border stays behind when the sticky header moves, a shadow moves with it. Drawing the column lines
// the same way in the header and the body keeps them in line. The lines between body rows are borders.
// Cells never wrap, so each column is as wide as its content; the Customer column (customerCol) takes
// whatever width is left over.
const th =
  'whitespace-nowrap px-4 py-3 font-medium shadow-[inset_0_-1px_0_var(--grid)] not-first:shadow-[inset_1px_0_0_var(--grid),inset_0_-1px_0_var(--grid)]';
const td = 'whitespace-nowrap px-4 py-3 not-first:shadow-[inset_1px_0_0_var(--grid)]';
const customerCol = 'w-full';

// A value with a copy button after it. The button shows on the row under the pointer, on the selected
// row and on keyboard focus, and always on a touch screen, which has no pointer to hover with. Hidden,
// it still takes its space, so the columns don't change width when it appears.
function Copyable({ value, label, children }: { value: string; label: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      <CopyButton
        value={value}
        label={label}
        className="opacity-0 group-hover:opacity-100 group-data-selected:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
      />
    </span>
  );
}

export function OrdersTable({
  orders,
  loading,
  busy = false,
  selectedId = null,
  onSelect,
  firstRowNumber = 1,
  footer,
  className,
}: OrdersTableProps) {
  const navigate = useNavigate();

  return (
    // The card is as tall as its rows, up to the room it is given; past that the rows scroll and the
    // header and footer stay put. So a short result has no empty space under its last row.
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900',
        colors.grid,
        className,
      )}
    >
      <div className={cn('scrollbar min-h-0 overflow-auto transition-opacity', busy && 'opacity-60')}>
        <table className="min-w-full text-sm">
          <thead className="sticky top-0 z-10 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            <tr>
              <th className={cn(th, 'text-right')}>#</th>
              <th className={th}>Order</th>
              <th className={cn(th, customerCol)}>Customer</th>
              <th className={th}>Status</th>
              <th className={th}>Placed</th>
              <th className={cn(th, 'text-right')}>Lines</th>
              <th className={cn(th, 'text-right')}>Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--grid)">
            {loading ? (
              Array.from({ length: 8 }, (_, i) => (
                <tr key={i}>
                  <td colSpan={columnCount} className={td}>
                    <div className="h-4 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
                  </td>
                </tr>
              ))
            ) : !orders || orders.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="px-4 py-12 text-center text-gray-500 dark:text-gray-400">
                  No orders match the filters.
                </td>
              </tr>
            ) : (
              orders.map((order, index) => {
                const selected = order.id === selectedId;
                return (
                  <tr
                    key={order.id}
                    // One click selects the row; a double click opens the order.
                    onClick={() => onSelect?.(order.id)}
                    onDoubleClick={() => navigate(orderPath(order.id))}
                    data-selected={selected || undefined}
                    className={cn('group cursor-pointer', selected ? colors.selected : colors.row)}
                  >
                    {/* The row's place in the list, for counting only: it changes with the page and the
                        filter, so the order number is what identifies an order. */}
                    <td className={cn(td, 'text-right tabular-nums text-gray-400 dark:text-gray-500')}>
                      {(firstRowNumber + index).toLocaleString('en-GB')}
                    </td>
                    <td className={cn(td, 'font-medium')}>
                      {/* A real link too: one click on the number opens the order, and keyboard users
                          and "open in new tab" work. The click also reaches the row, which selects it. */}
                      <Copyable value={String(order.id)} label="order number">
                        <Link to={orderPath(order.id)} className="text-blue-700 hover:underline dark:text-blue-400">
                          {order.id}
                        </Link>
                      </Copyable>
                    </td>
                    <td className={td}>
                      <Copyable value={order.customer} label="customer">
                        {/* The page's text can't be selected (see OrdersPage), except the customer's name. */}
                        <span className="select-text">{order.customer}</span>
                      </Copyable>
                    </td>
                    <td className={td}>
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className={cn(td, 'text-gray-600 dark:text-gray-400')}>
                      <Copyable value={formatDate(order.placedAt)} label="date placed">
                        {formatDate(order.placedAt)}
                      </Copyable>
                    </td>
                    <td className={cn(td, 'text-right tabular-nums')}>{order.lineCount}</td>
                    <td className={cn(td, 'text-right font-medium tabular-nums')}>{formatMoney(order.total)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {footer}
    </div>
  );
}
