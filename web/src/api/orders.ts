import { http } from './http';
import type { OrderDetail, OrderStatus, OrderSummary, PagedResult, PlaceOrderRequest } from './types';

export interface OrderListParams {
  page: number;
  pageSize: number;
  status?: OrderStatus;
  search?: string; // an order number (matches numbers starting with it) or part of a customer name
  from?: string;   // yyyy-MM-dd: placed on or after this day
  to?: string;     // yyyy-MM-dd: placed on or before this day
}

export async function getOrders(params: OrderListParams) {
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