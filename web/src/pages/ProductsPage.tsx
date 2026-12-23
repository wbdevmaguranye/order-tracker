import { DateRangeFilter } from '../components/DateRangeFilter';
import { ErrorPanel } from '../components/ErrorPanel';
import { ClearFiltersButton, ProductFilterField, StatusFilterField } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { Pagination } from '../components/Pagination';
import { ProductsTable } from '../components/ProductsTable';
import { ProductTotalsBar } from '../components/ProductTotalsBar';
import { parseIds, readOrderFilter, useListParams } from '../hooks/useListParams';
import { useProducts, useProductTotals } from '../hooks/useProducts';
import { productItemsPath } from '../lib/paths';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Every product, with its sales. The product filter picks which products are listed; the date and
// status filters pick which orders the sales figures count (and are carried over to a product's item
// list), and with either on, only products sold in a matching order are listed.
export function ProductsPage() {
  // The filters and page live in the URL, with the other lists' names: ?product=1&status=Delivered&from=….
  const { searchParams, page, setFilters, setPage } = useListParams();
  const { statuses, from, to } = readOrderFilter(searchParams);
  const productIds = parseIds(searchParams.getAll('product'));
  const filter = { productIds, statuses, from, to };
  const filtered = productIds.length + statuses.length > 0 || Boolean(from || to);

  const { data, error, loading, reload } = useProducts({ page, pageSize: PAGE_SIZE, ...filter });
  const totals = useProductTotals(filter);

  const selectedProductId = useUiStore(s => s.selectedProductId);
  const selectProduct = useUiStore(s => s.selectProduct);

  return (
    <ListPage
      crumbs={[{ label: 'Products' }, { label: 'List' }]}
      onRefresh={() => {
        reload();
        totals.reload();
      }}
      refreshing={loading || totals.loading}
      filters={
        <>
          <ProductFilterField productIds={productIds} setFilters={setFilters} />
          <DateRangeFilter label="Ordered" from={from} to={to} onChange={(f, t) => setFilters({ from: f, to: t })} />
          <StatusFilterField statuses={statuses} setFilters={setFilters} label="Order status" boxLabel="Order statuses" />
          {filtered && (
            <ClearFiltersButton
              onClick={() => setFilters({ product: undefined, status: undefined, from: undefined, to: undefined })}
            />
          )}
        </>
      }
      footer={
        <>
          <ProductTotalsBar totals={totals.data} filtered={filtered} busy={totals.loading} />
          {data && <Pagination page={data.page} totalPages={Math.max(data.totalPages, 1)} onPageChange={setPage} />}
        </>
      }
    >
      {error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : (
        <ProductsTable
          // A new page or filter remounts the table, so it starts scrolled to the top.
          key={JSON.stringify([filter, page])}
          products={data?.items}
          loading={loading && !data}
          busy={loading && !!data}
          selectedId={selectedProductId}
          onSelect={selectProduct}
          firstRowNumber={data ? (data.page - 1) * data.pageSize + 1 : 1}
          itemsPath={id => productItemsPath(id, { statuses, from, to })}
          className="min-h-0"
        />
      )}
    </ListPage>
  );
}
