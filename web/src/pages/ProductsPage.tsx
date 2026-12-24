import { useState } from 'react';
import { exportProducts } from '../api/products';
import type { ProductOption } from '../api/types';
import { ProductDialog } from '../components/CatalogDialogs';
import { commandButton, commandIcon } from '../components/CommandBar';
import { DateRangeFilter } from '../components/DateRangeFilter';
import { ErrorPanel } from '../components/ErrorPanel';
import { PencilIcon, PlusIcon } from '../components/icons';
import { ClearFiltersButton, ProductFilterField, StatusFilterField } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { Pagination } from '../components/Pagination';
import { ProductsTable } from '../components/ProductsTable';
import { ProductTotalsBar } from '../components/ProductTotalsBar';
import { SavedNotice } from '../components/SavedNotice';
import { parseIds, readOrderFilter, useListParams } from '../hooks/useListParams';
import { useProducts, useProductTotals } from '../hooks/useProducts';
import { cn } from '../lib/cn';
import { productItemsPath } from '../lib/paths';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Every product, with its sales. The product filter picks which products are listed; the date and
// status filters pick which orders the sales figures count (and are carried over to a product's item
// list), and with either on, only products sold in a matching order are listed. New product, and Edit
// (for the selected one), open the product form.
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
  // The selected product, if it's on this page: the one Edit changes.
  const selected = data?.items.find(p => p.id === selectedProductId) ?? null;

  const [editing, setEditing] = useState<ProductOption | 'new' | null>(null);   // the product form is open
  // What the form last saved, for the notice, with the list as it was then: until the list has loaded
  // again, the notice can't tell whether the product is in it.
  const [saved, setSaved] = useState<{ product: ProductOption; added: boolean; listBefore: typeof data } | null>(null);
  const unlisted = !!saved && !!data && data !== saved.listBefore && !data.items.some(p => p.id === saved.product.id);

  function reloadAll() {
    reload();
    totals.reload();
  }

  return (
    <>
      <ListPage
        title="Products"
        crumbs={[{ label: 'Products' }, { label: 'List' }]}
        rows={data?.totalCount}
        noun={['product', 'products']}
        onRefresh={reloadAll}
        refreshing={loading || totals.loading}
        csv={{ name: 'products', load: () => exportProducts(filter) }}
        commands={
          <>
            <button type="button" onClick={() => setEditing('new')} className={commandButton}>
              <PlusIcon className={cn(commandIcon, 'text-blue-600 dark:text-blue-400')} />
              New product
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => setEditing(selected)}
              title={selected ? `Change the details of ${selected.name}` : 'Select a product in the list to change its details'}
              className={commandButton}
            >
              <PencilIcon className={commandIcon} />
              Edit
            </button>
          </>
        }
        notice={
          saved && (
            <SavedNotice
              // Just that product, with every order counted: a new one hasn't sold yet.
              onShow={
                unlisted
                  ? () => setFilters({ product: String(saved.product.id), status: undefined, from: undefined, to: undefined })
                  : undefined
              }
              onDismiss={() => setSaved(null)}
            >
              {saved.added
                ? `Added ${saved.product.name} (${saved.product.sku}).`
                : `Saved the changes to ${saved.product.name} (${saved.product.sku}).`}
            </SavedNotice>
          )
        }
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

      {/* Outside the list page, whose text can't be selected. */}
      {editing && (
        <ProductDialog
          product={editing === 'new' ? null : editing}
          onSaved={product => {
            setSaved({ product, added: editing === 'new', listBefore: data });
            setEditing(null);
            selectProduct(product.id);
            reloadAll();
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
