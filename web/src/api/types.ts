export type OrderStatus = 'New' | 'Picking' | 'Shipped' | 'Delivered' | 'Cancelled';

export const ORDER_STATUSES: OrderStatus[] = ['New', 'Picking', 'Shipped', 'Delivered', 'Cancelled'];

export interface OrderSummary {
  id: number;
  customer: string;
  status: OrderStatus;
  placedAt: string;   // DateTime arrives as an ISO string in JSON
  total: number;      // decimal arrives as a JSON number
  lineCount: number;
}

export interface OrderLine {
  product: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderDetail {
  id: number;
  customer: string;
  status: OrderStatus;
  placedAt: string;
  note: string | null;
  lines: OrderLine[];
  total: number;
}

// Choices for the order number and customer pick lists.
export interface OrderOption {
  id: number;
  customer: string;
}

export interface CustomerOption {
  id: number;
  name: string;
}

// Totals over every order that matches the filters, not just one page.
export interface OrderTotals {
  orders: number;
  customers: number;
  lineItems: number;
  value: number;
}

// One line of an order, with its order's details: a row of the item list.
export interface OrderItem {
  id: number;
  orderId: number;
  customer: string;
  status: OrderStatus;
  placedAt: string;
  product: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

// Totals over every item that matches the filters. units: the quantities added up.
export interface ItemTotals {
  lineItems: number;
  orders: number;
  units: number;
  value: number;
}

export interface ProductOption {
  id: number;
  sku: string;
  name: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface PlaceOrderRequest {
  customerId: number;
  lines: { productId: number; quantity: number }[];
}