import { http } from './http';
import type { OrderDetail, OrderStatus, OrderSummary, OrderTotals, PagedResult, PlaceOrderRequest } from './types';

export interface OrderFilter {
  status?: OrderStatus;
  search?: string; // an order number (matches numbers starting with it) or part of a customer name
  from?: string;   // yyyy-MM-dd: placed on or after this day
  to?: string;     // yyyy-MM-dd: placed on or before this day
}

export interface OrderListParams extends OrderFilter {
  page: number;
  pageSize: number;
}

export async function getOrders(params: OrderListParams) {
  const { data } = await http.get<PagedResult<OrderSummary>>('/orders', { params });
  return data;
}

export async function getOrderTotals(filter: OrderFilter) {
  const { data } = await http.get<OrderTotals>('/orders/totals', { params: filter });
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