import { getCustomers, getCustomerTotals, type CustomerFilter, type CustomerListParams } from '../api/customers';
import { useAsync } from './useAsync';

// The filter as one string, to rerun a request when a filter changes: its lists are new arrays on every
// render, so they can't be compared as they are.
const customerKey = ({ customerIds, statuses, from, to }: CustomerFilter) =>
  JSON.stringify([customerIds, statuses, from, to]);

export function useCustomers({ page, pageSize, ...filter }: CustomerListParams) {
  return useAsync(() => getCustomers({ page, pageSize, ...filter }), [page, pageSize, customerKey(filter)]);
}

// Reloads when the filters change, not when the page does: the totals cover every page.
export function useCustomerTotals(filter: CustomerFilter) {
  return useAsync(() => getCustomerTotals(filter), [customerKey(filter)]);
}
