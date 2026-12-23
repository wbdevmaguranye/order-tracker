import { getFile, http } from './http';
import type {
  AddLineRequest,
  AddressInput,
  BulkStatusChangeRequest,
  BulkStatusChangeResult,
  ChangeLineRequest,
  ChangeStatusRequest,
  OrderDetail,
  OrderOption,
  OrderStatus,
  OrderSummary,
  OrderTotals,
  PagedResult,
  PlaceOrderRequest,
  SelectedOrder,
  TrackingInput,
} from './types';

// Each list matches any of its values; an empty or missing list doesn't filter.
export interface OrderFilter {
  statuses?: OrderStatus[];
  orderIds?: number[];
  customerIds?: number[];
  from?: string; // yyyy-MM-dd: placed on or after this day
  to?: string;   // yyyy-MM-dd: placed on or before this day
}

export interface OrderListParams extends OrderFilter {
  page: number;
  pageSize: number;
}

// The API's names for the filters in the query string. The item list uses the same names (api/items.ts).
export const filterQuery = ({ statuses, orderIds, customerIds, from, to }: OrderFilter) => ({
  status: statuses,
  order: orderIds,
  customer: customerIds,
  from,
  to,
});

export async function getOrders({ page, pageSize, ...filter }: OrderListParams) {
  const { data } = await http.get<PagedResult<OrderSummary>>('/orders', {
    params: { page, pageSize, ...filterQuery(filter) },
  });
  return data;
}

export async function getOrderTotals(filter: OrderFilter) {
  const { data } = await http.get<OrderTotals>('/orders/totals', { params: filterQuery(filter) });
  return data;
}

// Order numbers that start with `search`; with no search, the newest orders.
export async function lookupOrders(search: string) {
  const { data } = await http.get<OrderOption[]>('/orders/lookup', { params: { search: search || undefined } });
  return data;
}

export async function getOrder(id: number) {
  const { data } = await http.get<OrderDetail>(`/orders/${id}`);
  return data;
}

// Answers with the order as it is after the change, history included.
export async function changeOrderStatus(id: number, body: ChangeStatusRequest) {
  const { data } = await http.patch<OrderDetail>(`/orders/${id}/status`, body);
  return data;
}

// Every order matching the filters, for "select all matching orders". Refused (400) past MAX_MATCHING.
export async function getMatchingOrders(filter: OrderFilter) {
  const { data } = await http.get<SelectedOrder[]>('/orders/matching', { params: filterQuery(filter) });
  return data;
}

// Each order is changed on its own: ones that can't change are skipped, and the answer says which.
// Up to MAX_BULK_ORDERS a request.
// Where the order goes: until it ships. Answers with the order as it is now.
export async function setShippingAddress(id: number, address: AddressInput) {
  const { data } = await http.put<OrderDetail>(`/orders/${id}/shipping-address`, address);
  return data;
}

// Who delivers it and their tracking number: from picking on. Answers with the order as it is now.
export async function setTracking(id: number, body: TrackingInput) {
  const { data } = await http.put<OrderDetail>(`/orders/${id}/tracking`, body);
  return data;
}

// A new line, at the product's price today: until the order ships. Answers with the order as it is now.
export async function addOrderLine(id: number, body: AddLineRequest) {
  const { data } = await http.post<OrderDetail>(`/orders/${id}/lines`, body);
  return data;
}

// A new quantity for one of the order's lines, at the price it was added at: until the order ships.
export async function changeOrderLine(id: number, lineId: number, body: ChangeLineRequest) {
  const { data } = await http.patch<OrderDetail>(`/orders/${id}/lines/${lineId}`, body);
  return data;
}

// Takes a line off the order: until it ships, and never its last line. Answers with the order as it is now.
export async function removeOrderLine(id: number, lineId: number) {
  const { data } = await http.delete<OrderDetail>(`/orders/${id}/lines/${lineId}`);
  return data;
}

export async function changeOrderStatuses(body: BulkStatusChangeRequest) {
  const { data } = await http.patch<BulkStatusChangeResult>('/orders/status', body);
  return data;
}

export async function placeOrder(body: PlaceOrderRequest) {
  const { data } = await http.post<{ id: number }>('/orders', body);
  return data;
}

// Every order the filters match, every page, as a CSV file with the list's columns. Turned down (400)
// when more than MAX_EXPORT_ROWS match.
export const exportOrders = (filter: OrderFilter) => getFile('/orders/export', filterQuery(filter));
