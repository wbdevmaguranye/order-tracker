import type { OrderTotals } from '../api/types';
import { cn } from '../lib/cn';
import { formatMoney } from '../lib/format';
import { CopyButton } from './CopyButton';

interface OrderTotalsBarProps {
  totals: OrderTotals | undefined;
  filtered: boolean; // whether any filter is on, for the label
  busy?: boolean;    // new totals are loading: dim the old ones
}

const count = (n: number) => n.toLocaleString('en-GB');

// The totals of every order that matches the filters (all pages, not just this one), each with a copy
// button. Shown as the orders table's footer, right under the rows it adds up.
export function OrderTotalsBar({ totals, filtered, busy = false }: OrderTotalsBarProps) {
  const items = [
    { label: 'Orders', value: totals && count(totals.orders) },
    { label: 'Customers', value: totals && count(totals.customers) },
    { label: 'Line items', value: totals && count(totals.lineItems) },
    { label: 'Total value', value: totals && formatMoney(totals.value) },
  ];

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-8 gap-y-2 bg-gray-50 px-4 py-2.5 text-sm shadow-[inset_0_1px_0_var(--grid)] dark:bg-gray-800">
      <p className="text-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">
        {filtered ? 'Totals for the filtered orders' : 'Totals for all orders'}
      </p>

      <dl className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 transition-opacity', busy && 'opacity-60')}>
        {items.map(({ label, value }) => (
          <div key={label} className="flex items-center gap-1.5">
            <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
            <dd className="font-semibold text-gray-900 tabular-nums dark:text-gray-100">{value ?? '–'}</dd>
            {value && <CopyButton value={value} label={label.toLowerCase()} />}
          </div>
        ))}
      </dl>
    </div>
  );
}
