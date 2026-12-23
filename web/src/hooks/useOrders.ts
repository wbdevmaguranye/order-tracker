import { getOrder, getOrders, getOrderTotals, type OrderFilter, type OrderListParams } from '../api/orders';
import { useAsync } from './useAsync';

export function useOrders({ page, pageSize, status, search, from, to }: OrderListParams) {
  return useAsync(
    () => getOrders({ page, pageSize, status, search, from, to }),
    [page, pageSize, status, search, from, to],
  );
}

// Reloads when the filters change, not when the page does: the totals cover every page.
export function useOrderTotals({ status, search, from, to }: OrderFilter) {
  return useAsync(() => getOrderTotals({ status, search, from, to }), [status, search, from, to]);
}

export function useOrder(id: number | null) {
  return useAsync(() => (id === null ? Promise.resolve(null) : getOrder(id)), [id]);
}
