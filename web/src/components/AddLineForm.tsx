import { useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../api/http';
import { addOrderLine } from '../api/orders';
import { findProducts } from '../api/products';
import type { OrderDetail, ProductOption } from '../api/types';
import { cn } from '../lib/cn';
import { formatMoney } from '../lib/format';
import { plainButton, saveButton } from '../lib/statusActions';
import { STSearchSelect, type SelectOption } from './STSearchSelect';

const MAX_QUANTITY = 10_000;   // the API's AddLineRequest.MaxQuantity
const muted = 'text-gray-500 dark:text-gray-400';

interface AddLineFormProps {
  order: OrderDetail;
  onAdded: (order: OrderDetail) => void;   // the order as the API has it, with the new line
  onStale: (message: string) => void;      // the order changed meanwhile (it shipped, say): the form closes
  onCancel: () => void;
}

// A new line for the order, on the line items' toolbar: a product (searched by name or SKU), how many, and
// what that comes to at the product's price today, which the line keeps. Escape cancels.
export function AddLineForm({ order, onAdded, onStale, onCancel }: AddLineFormProps) {
  const [product, setProduct] = useState<ProductOption | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  // The products the search has found, by id: the pick list's options carry only an id and a label.
  const found = useRef(new Map<string, ProductOption>());

  const qty = Number(quantity);
  const qtyOk = Number.isInteger(qty) && qty >= 1 && qty <= MAX_QUANTITY;

  async function loadOptions(search: string): Promise<SelectOption[]> {
    const products = await findProducts({ search });
    for (const p of products) found.current.set(String(p.id), p);
    return products.map(p => ({ value: String(p.id), label: p.name, hint: `${p.sku}, ${formatMoney(p.price)}` }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!product) return setError('Choose a product.');
    if (!qtyOk) return setError(`The quantity must be a whole number from 1 to ${MAX_QUANTITY.toLocaleString('en-GB')}.`);
    setBusy(true);
    setError(null);
    try {
      onAdded(await addOrderLine(order.id, { productId: product.id, quantity: qty }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (e instanceof ApiError && e.status === 409) onStale(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={e => {
        // The product box uses Escape to close its list: only Escape elsewhere cancels the form.
        if (e.key === 'Escape' && !busy && !pickerRef.current?.contains(e.target as Node)) onCancel();
      }}
      className="flex w-full flex-wrap items-center gap-x-3 gap-y-2"
      aria-label="Add a line item"
    >
      <div ref={pickerRef} className="w-80 max-w-full">
        <STSearchSelect
          label="Product"
          placeholder="Search products by name or SKU"
          selected={product ? [{ value: String(product.id), label: product.name }] : []}
          onChange={chosen => setProduct(chosen[0] ? (found.current.get(chosen[0].value) ?? null) : null)}
          loadOptions={loadOptions}
          maxChips={1}
          single
        />
      </div>
      <label className="flex items-center gap-2">
        <span className={muted}>Quantity</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QUANTITY}
          step={1}
          value={quantity}
          onChange={e => setQuantity(e.target.value)}
          className="h-7 w-20 rounded-md border border-gray-300 bg-white px-2 text-sm tabular-nums focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none dark:border-gray-700 dark:bg-gray-900"
        />
      </label>
      {/* What the line will come to, so the price is seen before it's added. */}
      <span className={cn('tabular-nums', muted)} aria-live="polite">
        {product && qtyOk && (
          <>
            {qty.toLocaleString('en-GB')} × {formatMoney(product.price)} ={' '}
            <span className="font-medium text-gray-900 dark:text-gray-100">{formatMoney(qty * product.price)}</span>
          </>
        )}
      </span>
      <div className="ml-auto flex gap-2">
        <button type="button" disabled={busy} onClick={onCancel} className={plainButton}>
          Cancel
        </button>
        <button type="submit" disabled={busy} className={saveButton}>
          {busy ? 'Adding…' : 'Add line'}
        </button>
      </div>
      {error && (
        <p role="alert" className="w-full text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}
