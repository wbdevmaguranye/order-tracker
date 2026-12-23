import { getProducts, getProductTotals, type ProductFilter, type ProductListParams } from '../api/products';
import { useAsync } from './useAsync';

// The filter as one string, to rerun a request when a filter changes: its lists are new arrays on every
// render, so they can't be compared as they are.
const productKey = ({ productIds, statuses, from, to }: ProductFilter) =>
  JSON.stringify([productIds, statuses, from, to]);

export function useProducts({ page, pageSize, ...filter }: ProductListParams) {
  return useAsync(() => getProducts({ page, pageSize, ...filter }), [page, pageSize, productKey(filter)]);
}

// Reloads when the filters change, not when the page does: the totals cover every page.
export function useProductTotals(filter: ProductFilter) {
  return useAsync(() => getProductTotals(filter), [productKey(filter)]);
}
