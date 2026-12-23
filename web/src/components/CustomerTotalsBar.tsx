import type { CustomerTotals } from '../api/types';
import { formatCount, formatMoney } from '../lib/format';
import { TotalsBar } from './TotalsBar';

interface CustomerTotalsBarProps {
  totals: CustomerTotals | undefined;
  filtered: boolean; // whether any filter is on, for the label
  busy?: boolean;    // new totals are loading: dim the old ones
}

// The totals of every customer that matches the filters.
export function CustomerTotalsBar({ totals, filtered, busy }: CustomerTotalsBarProps) {
  return (
    <TotalsBar
      label={filtered ? 'Totals for the filtered customers' : 'Totals for all customers'}
      busy={busy}
      totals={[
        { label: 'Customers', value: totals && formatCount(totals.customers) },
        { label: 'Orders', value: totals && formatCount(totals.orders) },
        { label: 'Units bought', value: totals && formatCount(totals.units) },
        { label: 'Revenue', value: totals && formatMoney(totals.revenue) },
      ]}
    />
  );
}
