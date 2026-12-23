import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { exportOrders, getMatchingOrders } from '../api/orders';
import type { SelectedOrder } from '../api/types';
import { BulkOutcomeNotice, BulkStatusCommands, type BulkOutcome } from '../components/BulkStatusCommands';
import { commandButton, commandIcon, CommandDivider } from '../components/CommandBar';
import { ErrorPanel } from '../components/ErrorPanel';
import { PlusIcon } from '../components/icons';
import { ClearFiltersButton, OrderFilterFields } from '../components/ListFilters';
import { ListPage } from '../components/ListPage';
import { OrdersTable } from '../components/OrdersTable';
import { OrderTotalsBar } from '../components/OrderTotalsBar';
import { Pagination } from '../components/Pagination';
import { useBackTo } from '../hooks/useBackTo';
import { hasOrderFilter, noOrderFilter, readOrderFilter, useListParams } from '../hooks/useListParams';
import { filterKey, useOrders, useOrderTotals } from '../hooks/useOrders';
import { cn } from '../lib/cn';
import { NEW_ORDER_PATH } from '../lib/paths';
import { useUiStore } from '../stores/uiStore';

const PAGE_SIZE = 20;
const noOrders: SelectedOrder[] = [];

export function OrdersPage() {
  // The filters and page live in the URL: ?status=New&status=Cancelled&order=11003&customer=344&page=2.
  const { searchParams, page, setFilters, setPage } = useListParams();
  const filter = readOrderFilter(searchParams);
  const filtered = hasOrderFilter(filter);
  const back = useBackTo('List');

  const { data, error, loading, reload } = useOrders({ page, pageSize: PAGE_SIZE, ...filter });
  const totals = useOrderTotals(filter);

  // A bulk change can leave fewer pages than the one showing (all of page 2's New orders now Picking),
  // and so can an old link: go to the last page there is, in place of this one.
  const lastPage = data && Math.max(data.totalPages, 1);
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage, { replace: true });
    // setPage is a new function every render: page and lastPage say when to look again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, lastPage]);

  const selectedOrderId = useUiStore(s => s.selectedOrderId);
  const selectOrder = useUiStore(s => s.selectOrder);

  // The orders selected for a bulk status change, under these filters (see checkedOrders in the store).
  // Those on this page are taken from its rows, which are fresher than when they were selected.
  const listFilter = filterKey(filter);
  const checked = useUiStore(s => s.checkedOrders);
  const setCheckedOrders = useUiStore(s => s.setCheckedOrders);
  const pageRows = new Map(data?.items.map(o => [o.id, o]));
  const checkedOrders = (checked.filter === listFilter ? checked.orders : noOrders).map(o => pageRows.get(o.id) ?? o);
  const checkedIds = new Set(checkedOrders.map(o => o.id));

  function check(orders: SelectedOrder[], on: boolean) {
    const ids = new Set(orders.map(o => o.id));
    const others = checkedOrders.filter(o => !ids.has(o.id));
    setCheckedOrders(listFilter, on ? [...others, ...orders] : others);
  }

  // "Select all matching orders": every order the filters match, on every page, as they are now. They're
  // stored under the filters they were fetched for, even if those have changed meanwhile.
  const pageAllTicked = !!data?.items.length && data.items.every(o => checkedIds.has(o.id));
  async function selectAllMatching() {
    setCheckedOrders(listFilter, await getMatchingOrders(filter));
  }

  // What the last bulk change did, under the command bar. A new selection replaces it.
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null);
  if (checkedOrders.length > 0 && outcome) setOutcome(null);

  return (
    <ListPage
      crumbs={[{ label: 'Orders' }, { label: 'List' }]}
      onRefresh={() => {
        reload();
        totals.reload();
      }}
      refreshing={loading || totals.loading}
      csv={{ name: 'orders', rows: data?.totalCount, noun: ['order', 'orders'], load: () => exportOrders(filter) }}
      commands={
        <>
          {/* With the list's address, so the new order's breadcrumb (and Back, once it's placed) return here. */}
          <Link
            to={NEW_ORDER_PATH}
            state={back}
            className={cn(commandButton, 'hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white')}
          >
            <PlusIcon className={cn(commandIcon, 'text-blue-600 dark:text-blue-400')} />
            New order
          </Link>
          <CommandDivider />
          <BulkStatusCommands
            orders={checkedOrders}
            elsewhere={checkedOrders.filter(o => !pageRows.has(o.id)).length}
            matching={data?.totalCount}
            pageAllTicked={pageAllTicked}
            onSelectAll={selectAllMatching}
            onClear={() => setCheckedOrders(listFilter, [])}
            onChanged={result => {
              setCheckedOrders(listFilter, []);
              setOutcome(result);
              reload();
              totals.reload();
            }}
          />
        </>
      }
      notice={outcome && <BulkOutcomeNotice {...outcome} onDismiss={() => setOutcome(null)} />}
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
          checkedIds={checkedIds}
          onCheck={check}
          // Numbered from the page the rows belong to: with 20 rows a page, page 2 starts at 21.
          firstRowNumber={data ? (data.page - 1) * data.pageSize + 1 : 1}
          // No flex-1: the table is as tall as its rows, and only fills the room when it has more.
          className="min-h-0"
        />
      )}
    </ListPage>
  );
}
