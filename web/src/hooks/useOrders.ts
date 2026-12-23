import { getOrder, getOrders, getOrderTotals, type OrderFilter, type OrderListParams } from '../api/orders';
import { useAsync } from './useAsync';

// The filter as one string, to rerun a request when a filter changes: its lists are new arrays on
// every render, so they can't be compared as they are.
export const filterKey = ({ statuses, orderIds, customerIds, from, to }: OrderFilter) =>
  JSON.stringify([statuses, orderIds, customerIds, from, to]);

export function useOrders({ page, pageSize, ...filter }: OrderListParams) {
  return useAsync(() => getOrders({ page, pageSize, ...filter }), [page, pageSize, filterKey(filter)]);
}

// Reloads when the filters change, not when the page does: the totals cover every page.
export function useOrderTotals(filter: OrderFilter) {
  return useAsync(() => getOrderTotals(filter), [filterKey(filter)]);
}

export function useOrder(id: number | null) {
  return useAsync(() => (id === null ? Promise.resolve(null) : getOrder(id)), [id]);
}

// A customer's most recent orders (newest first), `count` of them, and how many they have in all.
export function useCustomerOrders(customerId: number | undefined, count: number) {
  return useAsync(
    () => (customerId === undefined ? Promise.resolve(undefined) : getOrders({ page: 1, pageSize: count, customerIds: [customerId] })),
    [customerId, count],
  );
}
