import { http } from './http';
import type { CustomerOption } from './types';

// Customers whose name contains `search` (all of them with no search, a page at a time), or with
// `ids`, those customers: how a page puts names to customer ids it has, say from its URL.
export async function findCustomers(params: { search?: string; ids?: number[] }) {
  const { data } = await http.get<CustomerOption[]>('/customers', {
    params: { search: params.search ?? undefined, ids: params.ids },
  });
  return data;
}
