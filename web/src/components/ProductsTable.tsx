import { Link, useNavigate } from 'react-router';
import type { ProductRow } from '../api/types';
import { formatCount, formatDate, formatMoney } from '../lib/format';
import { Copyable, DataTable, type Column } from './DataTable';
import { quiet } from './OrderCells';

interface ProductsTableProps {
  products: ProductRow[] | undefined;
  loading: boolean; // first load: show placeholder rows
  busy?: boolean;   // a later page or filter is loading: dim the old rows
  selectedId?: number | null;      // the highlighted row
  onSelect?: (id: number) => void; // a row was clicked once
  firstRowNumber?: number;         // the # of the first row: numbering carries on across pages
  itemsPath: (productId: number) => string; // the item list of a product, behind its figures
  className?: string;
}

// The product list: one row per product, with its sales. A double click, or a click on the name, opens
// the item list filtered to that product: every order line behind its figures.
export function ProductsTable({ products, selectedId, itemsPath, ...rest }: ProductsTableProps) {
  const navigate = useNavigate();

  const columns: Column<ProductRow>[] = [
    {
      header: 'SKU',
      className: `font-mono text-xs ${quiet}`,
      cell: p => (
        <Copyable value={p.sku} label="SKU">
          {p.sku}
        </Copyable>
      ),
    },
    {
      header: 'Product',
      grow: true,
      className: 'font-medium',
      cell: p => (
        <Copyable value={p.name} label="product">
          <Link
            to={itemsPath(p.id)}
            title={`Order lines of ${p.name}`}
            className="text-blue-700 hover:underline dark:text-blue-400"
          >
            {p.name}
          </Link>
        </Copyable>
      ),
    },
    { header: 'Price', align: 'right', className: quiet, cell: p => formatMoney(p.price) },
    { header: 'Orders', align: 'right', cell: p => formatCount(p.orders) },
    { header: 'Units sold', align: 'right', cell: p => formatCount(p.units) },
    { header: 'Revenue', align: 'right', className: 'font-medium', cell: p => formatMoney(p.revenue) },
    {
      header: 'Last ordered',
      className: quiet,
      cell: p =>
        p.lastOrderedAt ? (
          <Copyable value={formatDate(p.lastOrderedAt)} label="date last ordered">
            {formatDate(p.lastOrderedAt)}
          </Copyable>
        ) : (
          '–'
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={products}
      rowKey={p => p.id}
      selectedKey={selectedId}
      onOpen={p => navigate(itemsPath(p.id))}
      emptyText="No products match the filters."
      {...rest}
    />
  );
}
