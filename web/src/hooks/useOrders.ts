import { getOrder, getOrders } from '../api/orders';
import type { OrderStatus } from '../api/types';
import { useAsync } from './useAsync';

export function useOrders({ page, pageSize, status }: { page: number; pageSize: number; status?: OrderStatus }) {
  return useAsync(() => getOrders({ page, pageSize, status }), [page, pageSize, status]);
}

export function useOrder(id: number | null) {
  return useAsync(() => (id === null ? Promise.resolve(null) : getOrder(id)), [id]);
}
