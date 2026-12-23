import { getItems, getItemTotals, type ItemFilter, type ItemListParams } from '../api/items';
import { useAsync } from './useAsync';
import { filterKey } from './useOrders';

// The filter as one string, to rerun a request when a filter changes (see filterKey).
const itemKey = ({ productIds, ...filter }: ItemFilter) => JSON.stringify([filterKey(filter), productIds]);

export function useItems({ page, pageSize, ...filter }: ItemListParams) {
  return useAsync(() => getItems({ page, pageSize, ...filter }), [page, pageSize, itemKey(filter)]);
}

// Reloads when the filters change, not when the page does: the totals cover every page.
export function useItemTotals(filter: ItemFilter) {
  return useAsync(() => getItemTotals(filter), [itemKey(filter)]);
}
