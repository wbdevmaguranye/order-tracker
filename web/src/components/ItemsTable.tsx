import { useNavigate } from 'react-router';
import type { OrderItem } from '../api/types';
import { useBackTo } from '../hooks/useBackTo';
import { formatMoney } from '../lib/format';
import { orderPath } from '../lib/paths';
import { Copyable, DataTable, type Column } from './DataTable';
import { CustomerName, OrderNumber, PlacedDate, quiet } from './OrderCells';
import { OrderStatusBadge } from './OrderStatusBadge';

interface ItemsTableProps {
  items: OrderItem[] | undefined;
  loading: boolean; // first load: show placeholder rows
  busy?: boolean;   // a later page or filter is loading: dim the old rows
  selectedId?: number | null;      // the highlighted row
  onSelect?: (id: number) => void; // a row was clicked once
  firstRowNumber?: number;         // the # of the first row: numbering carries on across pages
  className?: string;
}

// The item list: one row per order line, with its order's details. A double click, or a click on the
// order number, opens the order the item belongs to.
export function ItemsTable({ items, selectedId, ...rest }: ItemsTableProps) {
  const navigate = useNavigate();
  const back = useBackTo('Items');

  const columns: Column<OrderItem>[] = [
    { header: 'Order', className: 'font-medium', cell: i => <OrderNumber id={i.orderId} back={back} /> },
    { header: 'Customer', cell: i => <CustomerName name={i.customer} /> },
    {
      header: 'Product',
      grow: true,
      cell: i => (
        <Copyable value={i.product} label="product">
          {i.product}
        </Copyable>
      ),
    },
    {
      header: 'SKU',
      className: `font-mono text-xs ${quiet}`,
      cell: i => (
        <Copyable value={i.sku} label="SKU">
          {i.sku}
        </Copyable>
      ),
    },
    { header: 'Status', cell: i => <OrderStatusBadge status={i.status} /> },
    { header: 'Placed', className: quiet, cell: i => <PlacedDate at={i.placedAt} /> },
    { header: 'Qty', align: 'right', cell: i => i.quantity.toLocaleString('en-GB') },
    { header: 'Unit price', align: 'right', className: quiet, cell: i => formatMoney(i.unitPrice) },
    { header: 'Total', align: 'right', className: 'font-medium', cell: i => formatMoney(i.total) },
  ];

  return (
    <DataTable
      columns={columns}
      rows={items}
      rowKey={i => i.id}
      selectedKey={selectedId}
      onOpen={i => navigate(orderPath(i.orderId), { state: back })}
      emptyText="No items match the filters."
      {...rest}
    />
  );
}
