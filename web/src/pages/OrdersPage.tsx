import { useSearchParams } from 'react-router';
import { ORDER_STATUSES, type OrderStatus } from '../api/types';
import { ErrorPanel } from '../components/ErrorPanel';
import { OrdersTable } from '../components/OrdersTable';
import { Pagination } from '../components/Pagination';
import { useOrders } from '../hooks/useOrders';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Only accept a status the app knows about; anything else in the URL means "all".
const parseStatus = (value: string | null): OrderStatus | undefined =>
  ORDER_STATUSES.find(s => s === value);

export function OrdersPage() {
  // The filter and page live in the URL, so refresh, back and shared links keep them.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const status = parseStatus(searchParams.get('status'));

  const { data, error, loading, reload } = useOrders({ page, pageSize: PAGE_SIZE, status });

  const selectedOrderId = useUiStore(s => s.selectedOrderId);
  const selectOrder = useUiStore(s => s.selectOrder);

  const setStatus = (next?: OrderStatus) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      if (next) params.set('status', next);
      else params.delete('status');
      params.delete('page'); // a new filter starts at page 1
      return params;
    });

  const setPage = (next: number) =>
    setSearchParams(prev => {
      const params = new URLSearchParams(prev);
      if (next > 1) params.set('page', String(next));
      else params.delete('page');
      return params;
    });

  return (
    // Fills the content area: the header and pagination keep their size, the table takes the rest and scrolls.
    // Its text can't be selected, so a drag or double click doesn't highlight it; the table opts the
    // customer names back in.
    <div className="flex min-h-0 flex-1 flex-col gap-4 select-none">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Orders</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {data ? `${data.totalCount.toLocaleString('en-GB')} orders` : '\u00a0'}
          </p>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          Status
          <select
            value={status ?? ''}
            onChange={e => setStatus(parseStatus(e.target.value))}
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
      </header>

      {error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : (
        <OrdersTable
          // A new page or filter remounts the table, so it starts scrolled to the top.
          key={`${status ?? 'all'}:${page}`}
          orders={data?.items}
          loading={loading && !data}
          busy={loading && !!data}
          selectedId={selectedOrderId}
          onSelect={selectOrder}
          // Numbered from the page the rows belong to: with 20 rows a page, page 2 starts at 21.
          firstRowNumber={data ? (data.page - 1) * data.pageSize + 1 : 1}
          className="min-h-0 flex-1"
        />
      )}

      {data && data.totalPages > 1 && (
        <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
      )}
    </div>
  );
}
