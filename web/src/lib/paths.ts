// Every link to an order is built here, so a URL change happens in one place.
export const orderPath = (id: number) => `/orders/${id}`;

// The item list: every line of every order. A fixed path wins over /orders/:id.
export const ITEMS_PATH = '/orders/items';

// URL params are always strings, and anyone can type anything into the address bar.
export function parseOrderId(param: string | undefined): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}
