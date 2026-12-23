import { Link, useNavigate } from 'react-router';
import type { CustomerRow } from '../api/types';
import { formatCount, formatDate, formatMoney } from '../lib/format';
import { Copyable, DataTable, type Column } from './DataTable';
import { CustomerName, quiet } from './OrderCells';

interface CustomersTableProps {
  customers: CustomerRow[] | undefined;
  loading: boolean; // first load: show placeholder rows
  busy?: boolean;   // a later page or filter is loading: dim the old rows
  selectedId?: number | null;      // the highlighted row
  onSelect?: (id: number) => void; // a row was clicked once
  firstRowNumber?: number;         // the # of the first row: numbering carries on across pages
  ordersPath: (customerId: number) => string; // the order list of a customer, behind their figures
  className?: string;
}

// The customer list: one row per customer, with their orders. A double click, or a click on the number of
// orders, opens the order list filtered to that customer. The name stays plain text, so it can be
// selected, as everywhere else.
export function CustomersTable({ customers, selectedId, ordersPath, ...rest }: CustomersTableProps) {
  const navigate = useNavigate();

  const columns: Column<CustomerRow>[] = [
    { header: 'Customer', grow: true, cell: c => <CustomerName name={c.name} /> },
    {
      header: 'Email',
      className: quiet,
      cell: c =>
        c.email ? (
          <Copyable value={c.email} label="email">
            {c.email}
          </Copyable>
        ) : (
          '–'
        ),
    },
    {
      header: 'Phone',
      className: `whitespace-nowrap ${quiet}`,
      cell: c =>
        c.phone ? (
          <Copyable value={c.phone} label="phone number">
            {c.phone}
          </Copyable>
        ) : (
          '–'
        ),
    },
    {
      header: 'Orders',
      align: 'right',
      cell: c =>
        c.orders > 0 ? (
          <Link
            to={ordersPath(c.id)}
            title={`Orders of ${c.name}`}
            className="font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            {formatCount(c.orders)}
          </Link>
        ) : (
          0
        ),
    },
    { header: 'Units bought', align: 'right', cell: c => formatCount(c.units) },
    { header: 'Revenue', align: 'right', className: 'font-medium', cell: c => formatMoney(c.revenue) },
    {
      header: 'Last ordered',
      className: quiet,
      cell: c =>
        c.lastOrderedAt ? (
          <Copyable value={formatDate(c.lastOrderedAt)} label="date last ordered">
            {formatDate(c.lastOrderedAt)}
          </Copyable>
        ) : (
          '–'
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={customers}
      rowKey={c => c.id}
      selectedKey={selectedId}
      onOpen={c => navigate(ordersPath(c.id))}
      emptyText="No customers match the filters."
      {...rest}
    />
  );
}
