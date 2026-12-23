import { useNavigate } from 'react-router';
import type { OrderSummary } from '../api/types';
import { useBackTo } from '../hooks/useBackTo';
import { formatMoney } from '../lib/format';
import { orderPath } from '../lib/paths';
import { DataTable, type Column } from './DataTable';
import { CustomerName, OrderNumber, PlacedDate, quiet } from './OrderCells';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrdersTableProps {
  orders: OrderSummary[] | undefined;
  loading: boolean; // first load: show placeholder rows
  busy?: boolean;   // a later page or filter is loading: dim the old rows
  selectedId?: number | null;      // the highlighted row
  onSelect?: (id: number) => void; // a row was clicked once
  firstRowNumber?: number;         // the # of the first row: numbering carries on across pages
  checkedIds?: ReadonlySet<number>;                               // orders ticked for a bulk change
  onCheck?: (orders: OrderSummary[], checked: boolean) => void;   // with both: a column of tick boxes
  className?: string;
}

// The order list: one row per order. A double click, or a click on the number, opens the order.
export function OrdersTable({ orders, selectedId, checkedIds, onCheck, ...rest }: OrdersTableProps) {
  const navigate = useNavigate();
  const back = useBackTo('Orders');

  const columns: Column<OrderSummary>[] = [
    { header: 'Order', className: 'font-medium', cell: o => <OrderNumber id={o.id} back={back} /> },
    { header: 'Customer', grow: true, cell: o => <CustomerName name={o.customer} /> },
    { header: 'Status', cell: o => <OrderStatusBadge status={o.status} /> },
    { header: 'Placed', className: quiet, cell: o => <PlacedDate at={o.placedAt} /> },
    { header: 'Lines', align: 'right', cell: o => o.lineCount },
    { header: 'Total', align: 'right', className: 'font-medium', cell: o => formatMoney(o.total) },
  ];

  return (
    <DataTable
      columns={columns}
      rows={orders}
      rowKey={o => o.id}
      selectedKey={selectedId}
      check={
        checkedIds && onCheck
          ? {
              keys: checkedIds,
              onChange: onCheck,
              label: o => `Select order ${o.id}`,
              allLabel: 'Select all orders on this page',
            }
          : undefined
      }
      onOpen={o => navigate(orderPath(o.id), { state: back })}
      emptyText="No orders match the filters."
      {...rest}
    />
  );
}
