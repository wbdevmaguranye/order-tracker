import type { ItemTotals } from '../api/types';
import { formatCount, formatMoney } from '../lib/format';
import { TotalsBar } from './TotalsBar';

interface ItemTotalsBarProps {
  totals: ItemTotals | undefined;
  filtered: boolean; // whether any filter is on, for the label
  busy?: boolean;    // new totals are loading: dim the old ones
}

// The totals of every item that matches the filters. Units: the quantities added up.
export function ItemTotalsBar({ totals, filtered, busy }: ItemTotalsBarProps) {
  return (
    <TotalsBar
      label={filtered ? 'Totals for the filtered items' : 'Totals for all items'}
      busy={busy}
      totals={[
        { label: 'Line items', value: totals && formatCount(totals.lineItems) },
        { label: 'Orders', value: totals && formatCount(totals.orders) },
        { label: 'Units', value: totals && formatCount(totals.units) },
        { label: 'Total value', value: totals && formatMoney(totals.value) },
      ]}
    />
  );
}
