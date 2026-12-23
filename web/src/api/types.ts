export type OrderStatus = 'New' | 'Picking' | 'Shipped' | 'Delivered' | 'Cancelled';

export const ORDER_STATUSES: OrderStatus[] = ['New', 'Picking', 'Shipped', 'Delivered', 'Cancelled'];

export interface OrderSummary {
  id: number;
  customer: string;
  status: OrderStatus;
  placedAt: string;   // DateTime arrives as an ISO string in JSON
  total: number;      // decimal arrives as a JSON number
  lineCount: number;
  nextStatuses: OrderStatus[];   // what the status may change to now (the API's rules)
}

export interface OrderLine {
  id: number;          // to change or remove it
  productId: number;
  product: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderStatusChange {
  id: number;
  from: OrderStatus;
  to: OrderStatus;
  changedAt: string;
  note: string | null;
}

// A change to an order's address or tracking, each value as text as it read then. from null: it was
// added; to null: it was removed.
export interface OrderEdit {
  id: number;
  field: 'ShippingAddress' | 'Tracking' | 'Lines';
  from: string | null;
  to: string | null;
  changedAt: string;
}

// Where an order goes. Name: who it's for, when that isn't the customer.
export interface Address {
  name: string | null;
  line1: string;
  line2: string | null;
  city: string;
  postcode: string;
  country: string;
}

// An address as typed into its form: any part can be blank here; the API says what's missing.
export type AddressInput = { [K in keyof Address]: string };

// An address found at a postcode (Ordnance Survey's, from Royal Mail), set out in the address form's boxes.
// label: the address on one line, for the pick list.
export interface AddressOption {
  id: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  postcode: string;
  country: string;
}

// The addresses at a postcode, in street and number order. totalCount: how many there are, more than are
// listed when a postcode has over 100.
export interface AddressSearch {
  postcode: string;
  addresses: AddressOption[];
  totalCount: number;
}

// The town and country a postcode is in (postcodes.io's data, through the API), to fill in an address.
// town: null when it can't be told from the postcode, and then note says so.
export interface PostcodePlace {
  postcode: string;
  town: string | null;
  country: string;
  note: string | null;
}

// Who delivers an order, and their tracking number. Both blank: none.
export interface TrackingInput {
  carrier: string;
  trackingNumber: string;
}

export interface OrderDetail {
  id: number;
  customerId: number;
  customer: string;
  status: OrderStatus;
  placedAt: string;
  note: string | null;
  lines: OrderLine[];
  total: number;
  history: OrderStatusChange[];   // recorded changes, oldest first; ones made before history was kept are missing
  edits: OrderEdit[];             // changes to its address and tracking, oldest first
  nextStatuses: OrderStatus[];    // what the status may change to now (the API's rules)
  shippingAddress: Address | null;   // null until it's given
  carrier: string | null;
  trackingNumber: string | null;
  canEditAddress: boolean;        // until it ships, or after if none was given (the API's rules)
  canEditTracking: boolean;       // from picking on, and not once cancelled
  canEditLines: boolean;          // lines can be added until it ships
}

// A line to add to an order: the product's price today is used. quantity: 1 to 10,000.
export interface AddLineRequest {
  productId: number;
  quantity: number;
}

// A new quantity for a line, which keeps the price it was added at. quantity: 1 to 10,000.
export interface ChangeLineRequest {
  quantity: number;
}

// from: the status the user saw. If the order has moved on since, the API refuses the change (409).
export interface ChangeStatusRequest {
  from: OrderStatus;
  to: OrderStatus;
  note?: string;
  carrier?: string;          // only when marking it as shipped
  trackingNumber?: string;
}

// The same change for many orders (up to MAX_BULK_ORDERS), each with the status the user saw it in.
export interface BulkStatusChangeRequest {
  orders: { id: number; from: OrderStatus }[];
  to: OrderStatus;
  note?: string;
}

export const MAX_BULK_ORDERS = 100;   // the API's BulkStatusChangeRequest.MaxOrders: one request's worth

// An order selected for a bulk change: what the change needs. A list row (OrderSummary) is one; "select
// all matching" fetches just these, up to MAX_MATCHING (the API's OrderService.MaxMatching).
export type SelectedOrder = Pick<OrderSummary, 'id' | 'status' | 'nextStatuses'>;

export const MAX_MATCHING = 1000;

// Why an order was left as it was. Moved: someone changed it after it was chosen.
export type SkipReason = 'Moved' | 'NotFound' | 'NotAllowed' | 'NoteTooLong';

export interface BulkStatusChangeResult {
  changed: number[];
  skipped: { id: number; reason: SkipReason }[];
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

// A customer's own details: what the customer form sends. Only the name is needed.
export interface CustomerDetails {
  name: string;
  email: string | null;
  phone: string | null;
}

// A customer as saved.
export interface Customer extends CustomerDetails {
  id: number;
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
  price: number;   // today's
}

// A product's own details: what the product form sends. The API keeps the SKU in capitals.
export type ProductDetails = Omit<ProductOption, 'id'>;

// A row of the product list: the product, and its sales in the orders the filters count.
export interface ProductRow {
  id: number;
  sku: string;
  name: string;
  price: number;                 // today's list price; a line keeps the price it was sold at
  orders: number;                // orders with this product
  units: number;                 // quantities added up
  revenue: number;
  lastOrderedAt: string | null;  // null: no order the filters count
}

// A row of the customer list: the customer, and their orders the filters count.
export interface CustomerRow {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  orders: number;
  units: number;                 // quantities added up
  revenue: number;
  lastOrderedAt: string | null;  // null: no order the filters count
}

// Totals over every customer that matches the filters.
export interface CustomerTotals {
  customers: number;
  orders: number;
  units: number;
  revenue: number;
}

// Totals over every product that matches the filters. orders: orders with any of those products.
export interface ProductTotals {
  products: number;
  orders: number;
  units: number;
  revenue: number;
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
  shippingAddress?: AddressInput;
}