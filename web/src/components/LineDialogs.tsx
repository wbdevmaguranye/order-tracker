import { useRef, useState, type ReactNode } from 'react';
import { addOrderLine, changeOrderLine, removeOrderLine } from '../api/orders';
import { findProducts } from '../api/products';
import type { OrderDetail, OrderLine, ProductOption } from '../api/types';
import { useOrderSave } from '../hooks/useOrderSave';
import { cn } from '../lib/cn';
import { formatCount, formatMoney } from '../lib/format';
import { inputClass, labelClass } from '../lib/forms';
import { dangerButton, plainButton, saveButton } from '../lib/statusActions';
import { Modal } from './Modal';
import { STSearchSelect, type SelectOption } from './STSearchSelect';

const MAX_QUANTITY = 10_000;   // the API's AddLineRequest.MaxQuantity
const muted = 'text-gray-500 dark:text-gray-400';
const badQuantity = `The quantity must be a whole number from 1 to ${MAX_QUANTITY.toLocaleString('en-GB')}.`;

interface LineDialogProps {
  order: OrderDetail;
  onSaved: (order: OrderDetail) => void;   // the order as the API has it now
  onStale: (message: string) => void;      // the order changed meanwhile (it shipped, say): the modal closes
  onClose: () => void;
}

// A quantity as typed: a whole number from 1 to MAX_QUANTITY, or null.
function readQuantity(text: string) {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY ? n : null;
}

// A new line for the order: a product (searched by name or SKU), how many, and what that comes to at the
// product's price today, which the line keeps.
export function AddLineDialog({ order, onSaved, onStale, onClose }: LineDialogProps) {
  const [product, setProduct] = useState<ProductOption | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [problem, setProblem] = useState<string | null>(null);   // found before sending
  const { busy, error, save } = useOrderSave(onSaved, onStale);
  // The products the search has found, by id: the pick list's options carry only an id and a label.
  const found = useRef(new Map<string, ProductOption>());
  const qty = readQuantity(quantity);
  // The product's lines already on the order: adding makes another, so say so.
  const already = product ? order.lines.filter(l => l.productId === product.id) : [];

  async function loadOptions(search: string): Promise<SelectOption[]> {
    const products = await findProducts({ search });
    for (const p of products) found.current.set(String(p.id), p);
    return products.map(p => ({ value: String(p.id), label: p.name, hint: `${p.sku}, ${formatMoney(p.price)}` }));
  }

  function submit() {
    if (!product) return setProblem('Choose a product.');
    if (qty === null) return setProblem(badQuantity);
    setProblem(null);
    save(() => addOrderLine(order.id, { productId: product.id, quantity: qty }));
  }

  return (
    <Modal
      title="Add line item"
      description={`Order ${order.id}, for ${order.customer}`}
      onSubmit={submit}
      onClose={onClose}
      busy={busy}
      error={problem ?? error}
      size="lg"
      overflowVisible
      actions={
        <>
          <button type="button" disabled={busy} onClick={onClose} className={plainButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={saveButton}>
            {busy ? 'Adding…' : 'Add line'}
          </button>
        </>
      }
    >
      <div>
        <span className={labelClass}>Product</span>
        <div className="mt-1" data-autofocus>
          <STSearchSelect
            label="Product"
            placeholder="Search by name or SKU"
            selected={product ? [{ value: String(product.id), label: product.name }] : []}
            onChange={chosen => {
              setProduct(chosen[0] ? (found.current.get(chosen[0].value) ?? null) : null);
              setProblem(null);
            }}
            loadOptions={loadOptions}
            maxChips={1}
            single
          />
        </div>
        <p className={cn('mt-1.5 text-xs', muted)}>
          {already.length > 0
            ? `Already on this order: ${already.map(l => `${formatCount(l.quantity)} at ${formatMoney(l.unitPrice)}`).join('; ')}. ` +
              'This adds another line. To change how many, change that line instead.'
            : 'The line keeps today’s price, even if the product’s price changes later.'}
        </p>
      </div>
      <QuantityFigures quantity={quantity} onChange={setQuantity} unitPrice={product?.price ?? null} />
    </Modal>
  );
}

// A new quantity for a line. Its price stays the one it was added at.
export function ChangeLineDialog({ order, line, onSaved, onStale, onClose }: LineDialogProps & { line: OrderLine }) {
  const [quantity, setQuantity] = useState(String(line.quantity));
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, error, save } = useOrderSave(onSaved, onStale);
  const qty = readQuantity(quantity);
  const unchanged = qty === line.quantity;

  function submit() {
    if (qty === null) return setProblem(badQuantity);
    setProblem(null);
    if (unchanged) return onClose();
    save(() => changeOrderLine(order.id, line.id, { quantity: qty }));
  }

  return (
    <Modal
      title="Change quantity"
      description={`${line.product} (${line.sku}), on order ${order.id}`}
      onSubmit={submit}
      onClose={onClose}
      busy={busy}
      error={problem ?? error}
      actions={
        <>
          <button type="button" disabled={busy} onClick={onClose} className={plainButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy || unchanged} className={saveButton}>
            {busy ? 'Saving…' : 'Save quantity'}
          </button>
        </>
      }
    >
      <QuantityFigures quantity={quantity} onChange={setQuantity} unitPrice={line.unitPrice} autoFocus />
      <p className={cn('text-xs', muted)}>
        Was {formatCount(line.quantity)}, {formatMoney(line.quantity * line.unitPrice)}. The line keeps the price it
        was added at.
      </p>
    </Modal>
  );
}

// Asks before taking a line off the order, saying what that does to its total. The order's only line
// can't go (the page doesn't offer it): an order with nothing in it is cancelled instead.
export function RemoveLineDialog({ order, line, onSaved, onStale, onClose }: LineDialogProps & { line: OrderLine }) {
  const { busy, error, save } = useOrderSave(onSaved, onStale);
  const lineTotal = line.quantity * line.unitPrice;

  return (
    <Modal
      title={`Remove ${line.product}?`}
      description={`Order ${order.id}, for ${order.customer}`}
      onSubmit={() => save(() => removeOrderLine(order.id, line.id))}
      onClose={onClose}
      busy={busy}
      error={error}
      actions={
        <>
          {/* First, so Enter doesn't remove the line by accident. */}
          <button type="button" disabled={busy} onClick={onClose} className={plainButton} data-autofocus>
            Keep line
          </button>
          <button type="submit" disabled={busy} className={dangerButton}>
            {busy ? 'Removing…' : 'Remove line'}
          </button>
        </>
      }
    >
      <p>
        {formatCount(line.quantity)} × {line.product} ({line.sku}) at {formatMoney(line.unitPrice)} comes off the
        order. Its total goes from {formatMoney(order.total)} to{' '}
        <span className="font-medium">{formatMoney(order.total - lineTotal)}</span>.
      </p>
      <p className={cn('text-xs', muted)}>The order’s log keeps a record of the line.</p>
    </Modal>
  );
}

interface QuantityFiguresProps {
  quantity: string;
  onChange: (quantity: string) => void;
  unitPrice: number | null;   // null: no product chosen yet
  autoFocus?: boolean;
}

// How many, beside the price each and what the line comes to, worked out as it's typed.
function QuantityFigures({ quantity, onChange, unitPrice, autoFocus }: QuantityFiguresProps) {
  const qty = readQuantity(quantity);
  return (
    <div className="grid grid-cols-3 gap-4">
      <label className={labelClass}>
        Quantity
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QUANTITY}
          step={1}
          required
          value={quantity}
          onChange={e => onChange(e.target.value)}
          onFocus={e => e.target.select()}
          className={cn(inputClass, 'tabular-nums')}
          data-autofocus={autoFocus || undefined}
        />
      </label>
      <Figure label="Unit price">{unitPrice === null ? <span className={muted}>Choose a product</span> : formatMoney(unitPrice)}</Figure>
      <Figure label="Line total" live>
        {unitPrice !== null && qty !== null ? <span className="font-semibold">{formatMoney(qty * unitPrice)}</span> : <span className={muted}>–</span>}
      </Figure>
    </div>
  );
}

// A worked-out figure, set beside a box of the same height so their values line up.
function Figure({ label, live, children }: { label: string; live?: boolean; children: ReactNode }) {
  return (
    <div>
      <div className="text-sm font-medium">{label}</div>
      <div className="mt-1 flex h-8.5 items-center tabular-nums" aria-live={live ? 'polite' : undefined}>
        {children}
      </div>
    </div>
  );
}
