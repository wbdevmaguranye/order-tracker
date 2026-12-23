import type { OrderTotals } from '../api/types';
import { formatCount, formatMoney } from '../lib/format';
import { TotalsBar } from './TotalsBar';

interface OrderTotalsBarProps {
  totals: OrderTotals | undefined;
  filtered: boolean; // whether any filter is on, for the label
  busy?: boolean;    // new totals are loading: dim the old ones
}

// The totals of every order that matches the filters.
export function OrderTotalsBar({ totals, filtered, busy }: OrderTotalsBarProps) {
  return (
    <TotalsBar
      label={filtered ? 'Totals for the filtered orders' : 'Totals for all orders'}
      busy={busy}
      totals={[
        { label: 'Orders', value: totals && formatCount(totals.orders) },
        { label: 'Customers', value: totals && formatCount(totals.customers) },
        { label: 'Line items', value: totals && formatCount(totals.lineItems) },
        { label: 'Total value', value: totals && formatMoney(totals.value) },
      ]}
    />
  );
}
