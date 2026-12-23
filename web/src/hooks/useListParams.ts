import { useSearchParams } from 'react-router';
import type { OrderFilter } from '../api/orders';
import { ORDER_STATUSES, type OrderStatus } from '../api/types';
import type { SelectOption } from '../components/STSearchSelect';

// The URL keys of the list filters. A list filter repeats its key: ?status=New&status=Cancelled.
export type FilterParam = 'status' | 'order' | 'customer' | 'from' | 'to' | 'product';
export type FilterValues = Partial<Record<FilterParam, string | string[] | undefined>>;

// Only accept values the app understands; anything else in the URL is ignored.
const isStatus = (value: string): value is OrderStatus => ORDER_STATUSES.some(s => s === value);
export const parseIds = (values: string[]) => values.filter(v => /^\d+$/.test(v)).map(Number);
const parseDate = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

// The order filters in the URL, which the order list and the item list share.
export function readOrderFilter(params: URLSearchParams) {
  return {
    statuses: params.getAll('status').filter(isStatus),
    orderIds: parseIds(params.getAll('order')),
    customerIds: parseIds(params.getAll('customer')),
    from: parseDate(params.get('from')),
    to: parseDate(params.get('to')),
  };
}

// A list page's filters and page number live in the URL, so refresh, back and shared links keep them.
export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  // Sets or removes filters: a list sets every value, an empty list or undefined removes the filter.
  // A new filter starts at page 1.
  const setFilters = (values: FilterValues) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      for (const [name, value] of Object.entries(values)) {
        params.delete(name);
        for (const v of [value ?? []].flat()) if (v) params.append(name, v);
      }
      params.delete('page');
      return params;
    });

  // replace: in place of the current history entry, so Back doesn't return to it (for corrections).
  const setPage = (next: number, { replace = false } = {}) =>
    setSearchParams(
      prev => {
        const params = new URLSearchParams(prev);
        if (next > 1) params.set('page', String(next));
        else params.delete('page');
        return params;
      },
      { replace },
    );

  return { searchParams, page, setFilters, setPage };
}

// The values of a pick list, for the URL.
export const values = (selected: SelectOption[]) => selected.map(o => o.value);

// Whether any order filter is on.
export const hasOrderFilter = ({ statuses = [], orderIds = [], customerIds = [], from, to }: OrderFilter) =>
  statuses.length + orderIds.length + customerIds.length > 0 || Boolean(from || to);

// Every order filter off, for Clear filters.
export const noOrderFilter: FilterValues = {
  status: undefined,
  order: undefined,
  customer: undefined,
  from: undefined,
  to: undefined,
};
