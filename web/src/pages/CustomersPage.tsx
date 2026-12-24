import { useState } from 'react';
import { exportCustomers } from '../api/customers';
import type { Customer } from '../api/types';
import { CustomerDialog } from '../components/CatalogDialogs';
import { commandButton, commandIcon } from '../components/CommandBar';
import { CustomersTable } from '../components/CustomersTable';
import { CustomerTotalsBar } from '../components/CustomerTotalsBar';
import { DateRangeFilter } from '../components/DateRangeFilter';
import { ErrorPanel } from '../components/ErrorPanel';
import { PencilIcon, PlusIcon } from '../components/icons';
import { ClearFiltersButton, CustomerFilterField, StatusFilterField } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { Pagination } from '../components/Pagination';
import { SavedNotice } from '../components/SavedNotice';
import { useCustomers, useCustomerTotals } from '../hooks/useCustomers';
import { readOrderFilter, useListParams } from '../hooks/useListParams';
import { cn } from '../lib/cn';
import { customerOrdersPath } from '../lib/paths';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;

// Every customer, with their orders. The customer filter picks which customers are listed; the date and
// status filters pick which orders the figures count (and are carried over to a customer's order list),
// and with either on, only customers with a matching order are listed. New customer, and Edit (for the
// selected one), open the customer form.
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
  // The selected customer, if they're on this page: the one Edit changes.
  const selected = data?.items.find(c => c.id === selectedCustomerId) ?? null;

  const [editing, setEditing] = useState<Customer | 'new' | null>(null);   // the customer form is open
  // What the form last saved, for the notice, with the list as it was then: until the list has loaded
  // again, the notice can't tell whether the customer is in it.
  const [saved, setSaved] = useState<{ customer: Customer; added: boolean; listBefore: typeof data } | null>(null);
  const unlisted = !!saved && !!data && data !== saved.listBefore && !data.items.some(c => c.id === saved.customer.id);

  function reloadAll() {
    reload();
    totals.reload();
  }

  return (
    <>
      <ListPage
        title="Customers"
        crumbs={[{ label: 'Customers' }, { label: 'List' }]}
        rows={data?.totalCount}
        noun={['customer', 'customers']}
        onRefresh={reloadAll}
        refreshing={loading || totals.loading}
        csv={{ name: 'customers', load: () => exportCustomers(filter) }}
        commands={
          <>
            <button type="button" onClick={() => setEditing('new')} className={commandButton}>
              <PlusIcon className={cn(commandIcon, 'text-blue-600 dark:text-blue-400')} />
              New customer
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => setEditing(selected)}
              title={selected ? `Change ${selected.name}’s details` : 'Select a customer in the list to change their details'}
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
              // Just that customer, with every order counted: a new one has none yet.
              onShow={
                unlisted
                  ? () => setFilters({ customer: String(saved.customer.id), status: undefined, from: undefined, to: undefined })
                  : undefined
              }
              onDismiss={() => setSaved(null)}
            >
              {saved.added ? `Added ${saved.customer.name}.` : `Saved the changes to ${saved.customer.name}.`}
            </SavedNotice>
          )
        }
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

      {/* Outside the list page, whose text can't be selected. */}
      {editing && (
        <CustomerDialog
          customer={editing === 'new' ? null : editing}
          onSaved={customer => {
            setSaved({ customer, added: editing === 'new', listBefore: data });
            setEditing(null);
            selectCustomer(customer.id);
            reloadAll();
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
