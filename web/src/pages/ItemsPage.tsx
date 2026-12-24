import { exportItems } from '../api/items';
import { ErrorPanel } from '../components/ErrorPanel';
import { ItemsTable } from '../components/ItemsTable';
import { ItemTotalsBar } from '../components/ItemTotalsBar';
import { ClearFiltersButton, OrderFilterFields, ProductFilterField } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { Pagination } from '../components/Pagination';
import { useItems, useItemTotals } from '../hooks/useItems';
import { hasOrderFilter, noOrderFilter, parseIds, readOrderFilter, useListParams } from '../hooks/useListParams';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Every line of every order: what was ordered, by whom, when. The order list's filters, plus product.
export function ItemsPage() {
  // The filters and page live in the URL, with the order list's names: ?product=1&status=New&page=2.
  const { searchParams, page, setFilters, setPage } = useListParams();
  const orderFilter = readOrderFilter(searchParams);
  const productIds = parseIds(searchParams.getAll('product'));
  const filter = { ...orderFilter, productIds };
  const filtered = hasOrderFilter(orderFilter) || productIds.length > 0;

  const { data, error, loading, reload } = useItems({ page, pageSize: PAGE_SIZE, ...filter });
  const totals = useItemTotals(filter);

  const selectedItemId = useUiStore(s => s.selectedItemId);
  const selectItem = useUiStore(s => s.selectItem);

  return (
    <ListPage
      title="Order items"
      crumbs={[{ label: 'Orders', to: '/orders' }, { label: 'Items' }]}
      rows={data?.totalCount}
      noun={['item', 'items']}
      onRefresh={() => {
        reload();
        totals.reload();
      }}
      refreshing={loading || totals.loading}
      csv={{ name: 'order-items', load: () => exportItems(filter) }}
      filters={
        <>
          <ProductFilterField productIds={productIds} setFilters={setFilters} />
          <OrderFilterFields filter={orderFilter} setFilters={setFilters} />
          {filtered && <ClearFiltersButton onClick={() => setFilters({ ...noOrderFilter, product: undefined })} />}
        </>
      }
      footer={
        <>
          <ItemTotalsBar totals={totals.data} filtered={filtered} busy={totals.loading} />
          {data && <Pagination page={data.page} totalPages={Math.max(data.totalPages, 1)} onPageChange={setPage} />}
        </>
      }
    >
      {error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : (
        <ItemsTable
          // A new page or filter remounts the table, so it starts scrolled to the top.
          key={JSON.stringify([filter, page])}
          items={data?.items}
          loading={loading && !data}
          busy={loading && !!data}
          selectedId={selectedItemId}
          onSelect={selectItem}
          firstRowNumber={data ? (data.page - 1) * data.pageSize + 1 : 1}
          className="min-h-0"
        />
      )}
    </ListPage>
  );
}
