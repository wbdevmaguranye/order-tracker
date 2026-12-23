import { findProducts } from '../api/products';
import { ErrorPanel } from '../components/ErrorPanel';
import { ItemsTable } from '../components/ItemsTable';
import { ItemTotalsBar } from '../components/ItemTotalsBar';
import { ClearFiltersButton, FilterField, OrderFilterFields } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { Pagination } from '../components/Pagination';
import { STSearchSelect, type SelectOption } from '../components/STSearchSelect';
import { useItems, useItemTotals } from '../hooks/useItems';
import { useLabels } from '../hooks/useLabels';
import { hasOrderFilter, noOrderFilter, parseIds, readOrderFilter, useListParams, values } from '../hooks/useListParams';
import { formatCountOf } from '../lib/format';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Choices for the product pick list, by name or SKU, from the API as you type.
const loadProductOptions = async (search: string): Promise<SelectOption[]> =>
  (await findProducts({ search })).map(p => ({ value: String(p.id), label: p.name, hint: p.sku }));
const loadProductNames = async (ids: number[]) =>
  (await findProducts({ ids })).map(p => ({ id: p.id, label: p.name }));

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
  const products = useLabels(productIds, loadProductNames);

  const selectedItemId = useUiStore(s => s.selectedItemId);
  const selectItem = useUiStore(s => s.selectItem);

  return (
    <ListPage
      title="Order items"
      count={data && formatCountOf(data.totalCount, 'item', 'items')}
      filters={
        <>
          <FilterField label="Product">
            <STSearchSelect
              label="Products"
              placeholder="All"
              className="w-56"
              selected={products.options()}
              loadOptions={loadProductOptions}
              onChange={next => {
                products.learn(next);
                setFilters({ product: values(next) });
              }}
            />
          </FilterField>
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
