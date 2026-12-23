import { ErrorPanel } from '../components/ErrorPanel';
import { ClearFiltersButton, OrderFilterFields } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { OrdersTable } from '../components/OrdersTable';
import { OrderTotalsBar } from '../components/OrderTotalsBar';
import { Pagination } from '../components/Pagination';
import { hasOrderFilter, noOrderFilter, readOrderFilter, useListParams } from '../hooks/useListParams';
import { useOrders, useOrderTotals } from '../hooks/useOrders';
import { formatCountOf } from '../lib/format';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

export function OrdersPage() {
  // The filters and page live in the URL: ?status=New&status=Cancelled&order=11003&customer=344&page=2.
  const { searchParams, page, setFilters, setPage } = useListParams();
  const filter = readOrderFilter(searchParams);
  const filtered = hasOrderFilter(filter);

  const { data, error, loading, reload } = useOrders({ page, pageSize: PAGE_SIZE, ...filter });
  const totals = useOrderTotals(filter);

  const selectedOrderId = useUiStore(s => s.selectedOrderId);
  const selectOrder = useUiStore(s => s.selectOrder);

  return (
    <ListPage
      title="Orders"
      count={data && formatCountOf(data.totalCount, 'order', 'orders')}
      filters={
        <>
          <OrderFilterFields filter={filter} setFilters={setFilters} />
          {filtered && <ClearFiltersButton onClick={() => setFilters(noOrderFilter)} />}
        </>
      }
      footer={
        <>
          <OrderTotalsBar totals={totals.data} filtered={filtered} busy={totals.loading} />
          {/* Shown even for a single page ("Page 1 of 1"), so the totals don't drop into its space. */}
          {data && <Pagination page={data.page} totalPages={Math.max(data.totalPages, 1)} onPageChange={setPage} />}
        </>
      }
    >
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
    </ListPage>
  );
}
