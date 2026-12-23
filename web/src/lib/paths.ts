// Every link to an order is built here, so a URL change happens in one place.
export const orderPath = (id: number) => `/orders/${id}`;

// The item list: every line of every order. A fixed path wins over /orders/:id.
export const ITEMS_PATH = '/orders/items';

// The item list filtered to one product, and to the orders a status and date range pick (the product
// list's sales filters): every line behind a product's figures.
export function productItemsPath(productId: number, filter: { statuses?: string[]; from?: string; to?: string }) {
  const params = new URLSearchParams({ product: String(productId) });
  for (const status of filter.statuses ?? []) params.append('status', status);
  if (filter.from) params.set('from', filter.from);
  if (filter.to) params.set('to', filter.to);
  return `${ITEMS_PATH}?${params}`;
}

// URL params are always strings, and anyone can type anything into the address bar.
export function parseOrderId(param: string | undefined): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}
