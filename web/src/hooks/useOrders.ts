import { getOrder, getOrders, type OrderListParams } from '../api/orders';
import { useAsync } from './useAsync';

export function useOrders({ page, pageSize, status, search, from, to }: OrderListParams) {
  return useAsync(
    () => getOrders({ page, pageSize, status, search, from, to }),
    [page, pageSize, status, search, from, to],
  );
}

export function useOrder(id: number | null) {
  return useAsync(() => (id === null ? Promise.resolve(null) : getOrder(id)), [id]);
}
