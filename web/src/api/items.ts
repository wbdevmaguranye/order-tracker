import { getFile, http } from './http';
import { filterQuery, type OrderFilter } from './orders';
import type { ItemTotals, OrderItem, PagedResult } from './types';

// The order list's filters, applied to each item's order, plus products.
export interface ItemFilter extends OrderFilter {
  productIds?: number[];
}

export interface ItemListParams extends ItemFilter {
  page: number;
  pageSize: number;
}

const itemQuery = ({ productIds, ...filter }: ItemFilter) => ({ ...filterQuery(filter), product: productIds });

// Every line of every order that matches the filters, a page at a time.
export async function getItems({ page, pageSize, ...filter }: ItemListParams) {
  const { data } = await http.get<PagedResult<OrderItem>>('/orders/items', {
    params: { page, pageSize, ...itemQuery(filter) },
  });
  return data;
}

export async function getItemTotals(filter: ItemFilter) {
  const { data } = await http.get<ItemTotals>('/orders/items/totals', { params: itemQuery(filter) });
  return data;
}

// Every item the filters match, every page, as a CSV file with the list's columns.
export const exportItems = (filter: ItemFilter) => getFile('/orders/items/export', itemQuery(filter));
