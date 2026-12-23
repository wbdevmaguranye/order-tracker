import { CustomersTable } from '../components/CustomersTable';
import { CustomerTotalsBar } from '../components/CustomerTotalsBar';
import { DateRangeFilter } from '../components/DateRangeFilter';
import { ErrorPanel } from '../components/ErrorPanel';
import { ClearFiltersButton, CustomerFilterField, StatusFilterField } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { Pagination } from '../components/Pagination';
import { useCustomers, useCustomerTotals } from '../hooks/useCustomers';
import { readOrderFilter, useListParams } from '../hooks/useListParams';
import { customerOrdersPath } from '../lib/paths';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Every customer, with their orders. The customer filter picks which customers are listed; the date and
// status filters pick which orders the figures count (and are carried over to a customer's order list),
// and with either on, only customers with a matching order are listed.
export function CustomersPage() {
  // The filters and page live in the URL, with the other lists' names: ?customer=2&status=New&from=….
  const { searchParams, page, setFilters, setPage } = useListParams();
  const { customerIds, statuses, from, to } = readOrderFilter(searchParams);
  const filter = { customerIds, statuses, from, to };
  const filtered = customerIds.length + statuses.length > 0 || Boolean(from || to);

  const { data, error, loading, reload } = useCustomers({ page, pageSize: PAGE_SIZE, ...filter });
  const totals = useCustomerTotals(filter);

  const selectedCustomerId = useUiStore(s => s.selectedCustomerId);
  const selectCustomer = useUiStore(s => s.selectCustomer);

  return (
    <ListPage
      crumbs={[{ label: 'Customers' }, { label: 'List' }]}
      onRefresh={() => {
        reload();
        totals.reload();
      }}
      refreshing={loading || totals.loading}
      filters={
        <>
          <CustomerFilterField customerIds={customerIds} setFilters={setFilters} />
          <DateRangeFilter label="Ordered" from={from} to={to} onChange={(f, t) => setFilters({ from: f, to: t })} />
          <StatusFilterField statuses={statuses} setFilters={setFilters} label="Order status" boxLabel="Order statuses" />
          {filtered && (
            <ClearFiltersButton
              onClick={() => setFilters({ customer: undefined, status: undefined, from: undefined, to: undefined })}
            />
          )}
        </>
      }
      footer={
        <>
          <CustomerTotalsBar totals={totals.data} filtered={filtered} busy={totals.loading} />
          {data && <Pagination page={data.page} totalPages={Math.max(data.totalPages, 1)} onPageChange={setPage} />}
        </>
      }
    >
      {error ? (
        <ErrorPanel message={error.message} onRetry={reload} />
      ) : (
        <CustomersTable
          // A new page or filter remounts the table, so it starts scrolled to the top.
          key={JSON.stringify([filter, page])}
          customers={data?.items}
          loading={loading && !data}
          busy={loading && !!data}
          selectedId={selectedCustomerId}
          onSelect={selectCustomer}
          firstRowNumber={data ? (data.page - 1) * data.pageSize + 1 : 1}
          ordersPath={id => customerOrdersPath(id, { statuses, from, to })}
          className="min-h-0"
        />
      )}
    </ListPage>
  );
}
