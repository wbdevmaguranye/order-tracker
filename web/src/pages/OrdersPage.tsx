import { useSearchParams } from 'react-router';
import { ORDER_STATUSES, type OrderStatus } from '../api/types';
import { DateRangeFilter } from '../components/DateRangeFilter';
import { ErrorPanel } from '../components/ErrorPanel';
import { XIcon } from '../components/icons';
import { OrdersTable } from '../components/OrdersTable';
import { OrderTotalsBar } from '../components/OrderTotalsBar';
import { Pagination } from '../components/Pagination';
import { SearchBox } from '../components/SearchBox';
import { useOrders, useOrderTotals } from '../hooks/useOrders';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Only accept values the app understands; anything else in the URL means no filter.
const parseStatus = (value: string | null): OrderStatus | undefined =>
  ORDER_STATUSES.find(s => s === value);
const parseDate = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

type Filter = 'status' | 'search' | 'from' | 'to';

export function OrdersPage() {
  // The filters and page live in the URL, so refresh, back and shared links keep them.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const status = parseStatus(searchParams.get('status'));
  const search = searchParams.get('search')?.trim() ?? undefined;
  const from = parseDate(searchParams.get('from'));
  const to = parseDate(searchParams.get('to'));
  const filtered = Boolean(status || search || from || to);

  const { data, error, loading, reload } = useOrders({ page, pageSize: PAGE_SIZE, status, search, from, to });
  const totals = useOrderTotals({ status, search, from, to });

  const selectedOrderId = useUiStore(s => s.selectedOrderId);
  const selectOrder = useUiStore(s => s.selectOrder);

  // Sets or removes filters in the URL. A new filter starts at page 1.
  // `replace` swaps the history entry instead of adding one: searching as you type would otherwise
  // fill the back button with half-typed searches.
  const setFilters = (values: Partial<Record<Filter, string | undefined>>, options?: { replace?: boolean }) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      for (const [name, value] of Object.entries(values)) {
        if (value) params.set(name, value);
        else params.delete(name);
      }
      params.delete('page');
      return params;
    }, options);

  const clearFilters = () => setFilters({ status: undefined, search: undefined, from: undefined, to: undefined });

  const setPage = (next: number) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      if (next > 1) params.set('page', String(next));
      else params.delete('page');
      return params;
    });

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

        <div className="flex flex-wrap items-center gap-3">
          <SearchBox
            label="Search by order number or customer"
            placeholder="Order number or customer"
            value={search ?? ''}
            onSearch={next => setFilters({ search: next }, { replace: true })}
          />

          <DateRangeFilter label="Placed" from={from} to={to} onChange={(f, t) => setFilters({ from: f, to: t })} />

          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            Status
            <select
              value={status ?? ''}
              onChange={e => setFilters({ status: parseStatus(e.target.value) })}
              className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            >
              <option value="">All</option>
              {ORDER_STATUSES.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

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
          key={[status, search, from, to, page].join(':')}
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
