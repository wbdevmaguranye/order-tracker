import { http } from './http';
import type { ProductOption } from './types';

// Products whose name or SKU contains `search` (all of them with no search, a page at a time), or with
// `ids`, those products: how a page puts names to product ids it has, say from its URL.
export async function findProducts(params: { search?: string; ids?: number[] }) {
  const { data } = await http.get<ProductOption[]>('/products', {
    params: { search: params.search || undefined, ids: params.ids },
  });
  return data;
}
