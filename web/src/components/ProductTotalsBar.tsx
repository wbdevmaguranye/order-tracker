import type { ProductTotals } from '../api/types';
import { formatCount, formatMoney } from '../lib/format';
import { TotalsBar } from './TotalsBar';

interface ProductTotalsBarProps {
  totals: ProductTotals | undefined;
  filtered: boolean; // whether any filter is on, for the label
  busy?: boolean;    // new totals are loading: dim the old ones
}

// The totals of every product that matches the filters. Orders: orders with any of those products.
export function ProductTotalsBar({ totals, filtered, busy }: ProductTotalsBarProps) {
  return (
    <TotalsBar
      label={filtered ? 'Totals for the filtered products' : 'Totals for all products'}
      busy={busy}
      totals={[
        { label: 'Products', value: totals && formatCount(totals.products) },
        { label: 'Orders', value: totals && formatCount(totals.orders) },
        { label: 'Units sold', value: totals && formatCount(totals.units) },
        { label: 'Revenue', value: totals && formatMoney(totals.revenue) },
      ]}
    />
  );
}
