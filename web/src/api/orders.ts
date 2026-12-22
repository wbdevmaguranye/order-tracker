import { http } from './http';
import type { OrderDetail, OrderStatus, OrderSummary, PagedResult, PlaceOrderRequest } from './types';

export async function getOrders(params: { page: number; pageSize: number; status?: OrderStatus }) {
  const { data } = await http.get<PagedResult<OrderSummary>>('/orders', { params });
  return data;
}

export async function getOrder(id: number) {
  const { data } = await http.get<OrderDetail>(`/orders/${id}`);
  return data;
}

export async function updateOrderStatus(id: number, status: OrderStatus) {
  await http.patch(`/orders/${id}/status`, { status });
}

export async function placeOrder(body: PlaceOrderRequest) {
  const { data } = await http.post<{ id: number }>('/orders', body);
  return data;
}