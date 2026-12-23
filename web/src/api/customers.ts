import { getFile, http } from './http';
import type { Customer, CustomerDetails, CustomerOption, CustomerRow, CustomerTotals, OrderStatus, PagedResult } from './types';

// The customer list's filters: which customers, and which of their orders the figures count (status,
// from, to: as on the order list). With an order filter on, only customers with a matching order are
// listed; with none, every customer is.
export interface CustomerFilter {
  customerIds?: number[];
  statuses?: OrderStatus[];
  from?: string; // yyyy-MM-dd
  to?: string;   // yyyy-MM-dd
}

export interface CustomerListParams extends CustomerFilter {
  page: number;
  pageSize: number;
}

// The API's names for the filters in the query string, the same as the other lists.
const customerQuery = ({ customerIds, statuses, from, to }: CustomerFilter) => ({
  customer: customerIds,
  status: statuses,
  from,
  to,
});

export async function getCustomers({ page, pageSize, ...filter }: CustomerListParams) {
  const { data } = await http.get<PagedResult<CustomerRow>>('/customers', {
    params: { page, pageSize, ...customerQuery(filter) },
  });
  return data;
}

export async function getCustomerTotals(filter: CustomerFilter) {
  const { data } = await http.get<CustomerTotals>('/customers/totals', { params: customerQuery(filter) });
  return data;
}

// Customers whose name contains `search` (all of them with no search, a page at a time), or with
// `ids`, those customers: how a page puts names to customer ids it has, say from its URL.
export async function findCustomers(params: { search?: string; ids?: number[] }) {
  const { data } = await http.get<CustomerOption[]>('/customers/lookup', {
    params: { search: params.search ?? undefined, ids: params.ids },
  });
  return data;
}

// A new customer, or new details for one (with `id`): the customer as saved. Refused (409) if another
// customer has the name.
export async function saveCustomer(details: CustomerDetails, id?: number) {
  const { data } = id === undefined
    ? await http.post<Customer>('/customers', details)
    : await http.put<Customer>(`/customers/${id}`, details);
  return data;
}

// Every customer the filters list, every page, as a CSV file with the list's columns.
export const exportCustomers = (filter: CustomerFilter) => getFile('/customers/export', customerQuery(filter));
