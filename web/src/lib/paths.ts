// Every link to an order is built here, so a URL change happens in one place.
export const orderPath = (id: number) => `/orders/${id}`;

// The item list: every line of every order. A fixed path wins over /orders/:id.
export const ITEMS_PATH = '/orders/items';

// Where a new order is written. Fixed too, so it wins over /orders/:id.
export const NEW_ORDER_PATH = '/orders/new';

// The status and date range filters of the product and customer lists, which pick the orders their
// figures count.
interface OrdersCounted {
  statuses?: string[];
  from?: string;
  to?: string;
}

// A list filtered to one product or customer, and to the same orders as the figures it was opened from.
function drillDownPath(path: string, key: 'product' | 'customer', id: number, { statuses, from, to }: OrdersCounted) {
  const params = new URLSearchParams({ [key]: String(id) });
  for (const status of statuses ?? []) params.append('status', status);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  return `${path}?${params}`;
}

// Every order line behind a product's figures.
export const productItemsPath = (productId: number, counted: OrdersCounted) =>
  drillDownPath(ITEMS_PATH, 'product', productId, counted);

// Every order behind a customer's figures.
export const customerOrdersPath = (customerId: number, counted: OrdersCounted) =>
  drillDownPath('/orders', 'customer', customerId, counted);

// URL params are always strings, and anyone can type anything into the address bar.
export function parseOrderId(param: string | undefined): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}
