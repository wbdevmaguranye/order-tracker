import { getFile, http } from './http';
import type { OrderStatus, PagedResult, ProductDetails, ProductOption, ProductRow, ProductTotals } from './types';

// The product list's filters: which products, and which orders their sales figures count (status, from,
// to: as on the order list). With an order filter on, only products sold in a matching order are listed;
// with none, every product is.
export interface ProductFilter {
  productIds?: number[];
  statuses?: OrderStatus[];
  from?: string; // yyyy-MM-dd
  to?: string;   // yyyy-MM-dd
}

export interface ProductListParams extends ProductFilter {
  page: number;
  pageSize: number;
}

// The API's names for the filters in the query string, the same as the other lists.
const productQuery = ({ productIds, statuses, from, to }: ProductFilter) => ({
  product: productIds,
  status: statuses,
  from,
  to,
});

export async function getProducts({ page, pageSize, ...filter }: ProductListParams) {
  const { data } = await http.get<PagedResult<ProductRow>>('/products', {
    params: { page, pageSize, ...productQuery(filter) },
  });
  return data;
}

export async function getProductTotals(filter: ProductFilter) {
  const { data } = await http.get<ProductTotals>('/products/totals', { params: productQuery(filter) });
  return data;
}

// Products whose name or SKU contains `search` (all of them with no search, a page at a time), or with
// `ids`, those products: how a page puts names to product ids it has, say from its URL.
export async function findProducts(params: { search?: string; ids?: number[] }) {
  const { data } = await http.get<ProductOption[]>('/products/lookup', {
    params: { search: params.search || undefined, ids: params.ids },
  });
  return data;
}

// A new product, or new details for one (with `id`): the product as saved. Refused (409) if another
// product has the SKU. A new price is for orders from now on: lines already on orders keep theirs.
export async function saveProduct(details: ProductDetails, id?: number) {
  const { data } = id === undefined
    ? await http.post<ProductOption>('/products', details)
    : await http.put<ProductOption>(`/products/${id}`, details);
  return data;
}

// Every product the filters list, every page, as a CSV file with the list's columns.
export const exportProducts = (filter: ProductFilter) => getFile('/products/export', productQuery(filter));
