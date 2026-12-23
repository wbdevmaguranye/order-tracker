import type { ReactNode } from 'react';
import { findCustomers } from '../api/customers';
import { lookupOrders } from '../api/orders';
import { findProducts } from '../api/products';
import { ORDER_STATUSES, type OrderStatus } from '../api/types';
import { useLabels } from '../hooks/useLabels';
import { values, type FilterValues, type readOrderFilter } from '../hooks/useListParams';
import { DateRangeFilter } from './DateRangeFilter';
import { XIcon } from './icons';
import { STSearchSelect, type SelectOption } from './STSearchSelect';

// A filter's name beside its box. Not a <label>: a click on a label goes to the first control inside
// it, which in a pick list can be a chip's remove button. The box carries its own accessible name.
export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
      <span aria-hidden>{label}</span>
      {children}
    </div>
  );
}

// Red, so it stands apart from the filters themselves.
export function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25"
    >
      <XIcon className="size-3.5" />
      Clear filters
    </button>
  );
}

const statusOptions: SelectOption[] = ORDER_STATUSES.map(s => ({ value: s, label: s }));

// Choices for the pick lists, from the API as you type.
const loadOrderOptions = async (search: string): Promise<SelectOption[]> =>
  (await lookupOrders(search)).map(o => ({ value: String(o.id), label: String(o.id), hint: o.customer }));
const loadCustomerOptions = async (search: string): Promise<SelectOption[]> =>
  (await findCustomers({ search })).map(c => ({ value: String(c.id), label: c.name }));
const loadCustomerNames = async (ids: number[]) =>
  (await findCustomers({ ids })).map(c => ({ id: c.id, label: c.name }));

// Pasting a list of order numbers ("11003, 9887" or one per line) picks them all at once.
// A single number is pasted as text instead, to search with.
const parseOrderNumbers = (text: string): SelectOption[] | null => {
  const numbers = text.split(/[\s,;]+/).filter(t => /^\d+$/.test(t));
  return numbers.length > 1 ? numbers.map(n => ({ value: n, label: n })) : null;
};

interface OrderFilterFieldsProps {
  filter: ReturnType<typeof readOrderFilter>;
  setFilters: (values: FilterValues) => void;
}

// The filters on an order's details, which the order list and the item list share: order number,
// customer, date placed and status.
export function OrderFilterFields({ filter, setFilters }: OrderFilterFieldsProps) {
  const { statuses, orderIds, customerIds, from, to } = filter;

  return (
    <>
      <FilterField label="Order">
        <STSearchSelect
          label="Order numbers"
          placeholder="All"
          inputMode="numeric"
          className="w-48"
          selected={orderIds.map(id => ({ value: String(id), label: String(id) }))}
          loadOptions={loadOrderOptions}
          parsePaste={parseOrderNumbers}
          onChange={next => setFilters({ order: values(next) })}
        />
      </FilterField>

      <CustomerFilterField customerIds={customerIds} setFilters={setFilters} />

      <DateRangeFilter label="Placed" from={from} to={to} onChange={(f, t) => setFilters({ from: f, to: t })} />

      <StatusFilterField statuses={statuses} setFilters={setFilters} />
    </>
  );
}

// Customers, by name: on the order and item lists, and the customer list.
export function CustomerFilterField({
  customerIds,
  setFilters,
}: {
  customerIds: number[];
  setFilters: (values: FilterValues) => void;
}) {
  const customers = useLabels(customerIds, loadCustomerNames);
  return (
    <FilterField label="Customer">
      <STSearchSelect
        label="Customers"
        placeholder="All"
        className="w-56"
        selected={customers.options()}
        loadOptions={loadCustomerOptions}
        onChange={next => {
          customers.learn(next);
          setFilters({ customer: values(next) });
        }}
      />
    </FilterField>
  );
}

// Order status. `label`: the filter's name beside the box, and `boxLabel` the box's name for screen
// readers: "Order status" and "Order statuses" on a page that isn't a list of orders.
export function StatusFilterField({
  statuses,
  setFilters,
  label = 'Status',
  boxLabel = 'Statuses',
}: {
  statuses: OrderStatus[];
  setFilters: (values: FilterValues) => void;
  label?: string;
  boxLabel?: string;
}) {
  return (
    <FilterField label={label}>
      <STSearchSelect
        label={boxLabel}
        placeholder="All"
        className="w-56"
        selected={statuses.map(s => ({ value: s, label: s }))}
        options={statusOptions}
        onChange={next => setFilters({ status: values(next) })}
      />
    </FilterField>
  );
}

// Choices for the product pick list, by name or SKU, from the API as you type.
const loadProductOptions = async (search: string): Promise<SelectOption[]> =>
  (await findProducts({ search })).map(p => ({ value: String(p.id), label: p.name, hint: p.sku }));
const loadProductNames = async (ids: number[]) =>
  (await findProducts({ ids })).map(p => ({ id: p.id, label: p.name }));

// Products, by name or SKU: on the item list and the product list.
export function ProductFilterField({
  productIds,
  setFilters,
}: {
  productIds: number[];
  setFilters: (values: FilterValues) => void;
}) {
  const products = useLabels(productIds, loadProductNames);
  return (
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
  );
}
