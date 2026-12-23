import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { findCustomers } from '../api/customers';
import { lookupOrders } from '../api/orders';
import { ORDER_STATUSES, type OrderStatus } from '../api/types';
import { DateRangeFilter } from '../components/DateRangeFilter';
import { ErrorPanel } from '../components/ErrorPanel';
import { XIcon } from '../components/icons';
import { OrdersTable } from '../components/OrdersTable';
import { OrderTotalsBar } from '../components/OrderTotalsBar';
import { Pagination } from '../components/Pagination';
import { STSearchSelect, type SelectOption } from '../components/STSearchSelect';
import { useAsync } from '../hooks/useAsync';
import { useOrders, useOrderTotals } from '../hooks/useOrders';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Only accept values the app understands; anything else in the URL is ignored.
const isStatus = (value: string): value is OrderStatus => ORDER_STATUSES.some(s => s === value);
const parseIds = (values: string[]) => values.filter(v => /^\d+$/.test(v)).map(Number);
const parseDate = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

type Filter = 'status' | 'order' | 'customer' | 'from' | 'to';

const statusOptions: SelectOption[] = ORDER_STATUSES.map(s => ({ value: s, label: s }));

// Choices for the pick lists, from the API as you type.
const loadOrderOptions = async (search: string): Promise<SelectOption[]> =>
  (await lookupOrders(search)).map(o => ({ value: String(o.id), label: String(o.id), hint: o.customer }));
const loadCustomerOptions = async (search: string): Promise<SelectOption[]> =>
  (await findCustomers({ search })).map(c => ({ value: String(c.id), label: c.name }));

// Pasting a list of order numbers ("11003, 9887" or one per line) picks them all at once.
// A single number is pasted as text instead, to search with.
const parseOrderNumbers = (text: string): SelectOption[] | null => {
  const numbers = text.split(/[\s,;]+/).filter(t => /^\d+$/.test(t));
  return numbers.length > 1 ? numbers.map(n => ({ value: n, label: n })) : null;
};

export function OrdersPage() {
  // The filters and page live in the URL, so refresh, back and shared links keep them. A list filter
  // repeats its key: ?status=New&status=Cancelled&order=11003&customer=344.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const statuses = searchParams.getAll('status').filter(isStatus);
  const orderIds = parseIds(searchParams.getAll('order'));
  const customerIds = parseIds(searchParams.getAll('customer'));
  const from = parseDate(searchParams.get('from'));
  const to = parseDate(searchParams.get('to'));
  const filter = { statuses, orderIds, customerIds, from, to };
  const filtered = statuses.length + orderIds.length + customerIds.length > 0 || Boolean(from || to);

  const { data, error, loading, reload } = useOrders({ page, pageSize: PAGE_SIZE, ...filter });
  const totals = useOrderTotals(filter);
  const customerNames = useCustomerNames(customerIds);

  const selectedOrderId = useUiStore(s => s.selectedOrderId);
  const selectOrder = useUiStore(s => s.selectOrder);

  // Sets or removes filters in the URL: a list sets every value, an empty list or undefined removes
  // the filter. A new filter starts at page 1.
  const setFilters = (values: Partial<Record<Filter, string | string[] | undefined>>) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      for (const [name, value] of Object.entries(values)) {
        params.delete(name);
        for (const v of [value ?? []].flat()) if (v) params.append(name, v);
      }
      params.delete('page');
      return params;
    });

  const clearFilters = () =>
    setFilters({ status: undefined, order: undefined, customer: undefined, from: undefined, to: undefined });

  const setPage = (next: number) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      if (next > 1) params.set('page', String(next));
      else params.delete('page');
      return params;
    });

  const values = (selected: SelectOption[]) => selected.map(o => o.value);

  return (
    // Fills the content area: the header and pagination keep their size; the table is as tall as its
    // rows, and scrolls when they don't fit.
    // Its text can't be selected, so a drag or double click doesn't highlight it; the table opts the
    // customer names back in.
    <div className="flex min-h-0 flex-1 flex-col gap-4 select-none">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Orders</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {data
              ? `${data.totalCount.toLocaleString('en-GB')} ${data.totalCount === 1 ? 'order' : 'orders'}`
              : '\u00a0'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <FilterField label="Order">
            <STSearchSelect
              label="Order numbers"
              placeholder="All"
              inputMode="numeric"
              className="w-48"
              selected={orderIds.map(id => ({ value: String(id), label: String(id) }))}
              loadOptions={loadOrderOptions}
              parsePaste={parseOrderNumbers}
              onChange={next => setFilters({ order: values(next) })}
            />
          </FilterField>

          <FilterField label="Customer">
            <STSearchSelect
              label="Customers"
              placeholder="All"
              className="w-56"
              selected={customerIds.map(id => ({ value: String(id), label: customerNames.get(id) ?? NAME_PENDING }))}
              loadOptions={loadCustomerOptions}
              onChange={next => {
                customerNames.learn(next);
                setFilters({ customer: values(next) });
              }}
            />
          </FilterField>

          <DateRangeFilter label="Placed" from={from} to={to} onChange={(f, t) => setFilters({ from: f, to: t })} />

          <FilterField label="Status">
            <STSearchSelect
              label="Statuses"
              placeholder="All"
              className="w-56"
              selected={statuses.map(s => ({ value: s, label: s }))}
              options={statusOptions}
              onChange={next => setFilters({ status: values(next) })}
            />
          </FilterField>

          {/* Red, so it stands apart from the filters themselves. */}
          {filtered && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25"
            >
              <XIcon className="size-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </header>

      {error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : (
        <OrdersTable
          // A new page or filter remounts the table, so it starts scrolled to the top.
          key={JSON.stringify([filter, page])}
          orders={data?.items}
          loading={loading && !data}
          busy={loading && !!data}
          selectedId={selectedOrderId}
          onSelect={selectOrder}
          // Numbered from the page the rows belong to: with 20 rows a page, page 2 starts at 21.
          firstRowNumber={data ? (data.page - 1) * data.pageSize + 1 : 1}
          // No flex-1: the table is as tall as its rows, and only fills the room when it has more.
          className="min-h-0"
        />
      )}

      {/* Always at the bottom of the screen (mt-auto takes up any spare height above it), so the totals
          and pagination stay in one place however few rows a filter leaves. The pagination shows even
          for a single page ("Page 1 of 1"), so the totals don't drop into its space. */}
      <div className="mt-auto flex flex-col gap-4">
        <OrderTotalsBar totals={totals.data} filtered={filtered} busy={totals.loading} />
        {data && (
          <Pagination page={data.page} totalPages={Math.max(data.totalPages, 1)} onPageChange={setPage} />
        )}
      </div>
    </div>
  );
}

// A filter's name beside its box. Not a <label>: a click on a label goes to the first control inside
// it, which in a pick list can be a chip's remove button. The box carries its own accessible name.
function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
      <span aria-hidden>{label}</span>
      {children}
    </div>
  );
}

// Shown in a customer chip until the customer's name has arrived.
const NAME_PENDING = '…';

// Names for the customer ids in the filter. The URL holds only ids, so the names of customers picked
// in the list are remembered as they are picked (learn), and any others, as after a refresh or from a
// shared link, are fetched.
function useCustomerNames(ids: number[]) {
  const [learned, setLearned] = useState<ReadonlyMap<number, string>>(new Map());
  const missing = ids.filter(id => !learned.has(id));
  const fetched = useAsync(
    () => (missing.length > 0 ? findCustomers({ ids: missing }) : Promise.resolve([])),
    [missing.join(',')],
  );

  const names = new Map(learned);
  for (const c of fetched.data ?? []) if (!names.has(c.id)) names.set(c.id, c.name);

  return {
    get: (id: number) => names.get(id),
    learn: (picked: SelectOption[]) =>
      setLearned(prev => {
        const next = new Map(prev);
        for (const o of picked) if (o.label !== NAME_PENDING) next.set(Number(o.value), o.label);
        return next;
      }),
  };
}
