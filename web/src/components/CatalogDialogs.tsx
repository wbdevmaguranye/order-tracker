import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { saveCustomer } from '../api/customers';
import { ApiError } from '../api/http';
import { saveProduct } from '../api/products';
import type { Customer, CustomerDetails, ProductDetails, ProductOption } from '../api/types';
import { cn } from '../lib/cn';
import { formatMoney } from '../lib/format';
import { inputClass, invalidInputClass, labelClass } from '../lib/forms';
import { plainButton, saveButton } from '../lib/statusActions';
import { Modal } from './Modal';

const muted = 'text-gray-500 dark:text-gray-400';

// The API's limits (api/Entities/Customer.cs and Product.cs): a box takes no more than its column holds.
const CUSTOMER_NAME_MAX = 100;
const EMAIL_MAX = 200;
const PHONE_MAX = 30;
const SKU_MAX = 20;
const PRODUCT_NAME_MAX = 100;
const MAX_PRICE = 99_999_999.99;

// The API's checks (api/Dtos/CatalogDtos.cs), made here first so a slip is pointed out straight away.
const emailShape = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/;
const phoneShape = /^[0-9 +\-()]+$/;
const skuShape = /^[A-Z0-9]([A-Z0-9\-_./]*[A-Z0-9])?$/;

// What's wrong, and the box it's about (none: a problem with no one box, such as a lost connection).
interface Problem<F extends string> {
  field: F | null;
  message: string;
}

type CustomerField = 'name' | 'email' | 'phone';
type ProductField = 'name' | 'sku' | 'price';

interface CustomerDialogProps {
  customer?: Customer | null;   // the one to change; none: a new customer
  onSaved: (customer: Customer) => void;
  onClose: () => void;
}

// A new customer, or new details for one: a name (all that's needed, and no two customers can share one,
// as the pick lists show only names), an email address and a phone number.
export function CustomerDialog({ customer, onSaved, onClose }: CustomerDialogProps) {
  const [values, setValues] = useState({
    name: customer?.name ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
  });
  const ids: Record<CustomerField, string> = { name: useId(), email: useId(), phone: useId() };
  const { busy, problem, point, clear, save } = useFormSave(ids);

  const details: CustomerDetails = { name: values.name.trim(), email: clean(values.email), phone: clean(values.phone) };
  const unchanged =
    !!customer && details.name === customer.name && details.email === customer.email && details.phone === customer.phone;
  const renamed = !!customer && details.name !== '' && details.name !== customer.name;

  function submit() {
    const found = checkCustomer(details);
    if (found) return point(found);
    if (unchanged) return onClose();
    save(() => saveCustomer(details, customer?.id), onSaved, 'name');
  }

  const field = (key: CustomerField) => ({
    id: ids[key],
    value: values[key],
    invalid: problem?.field === key,
    onChange: (value: string) => {
      setValues(v => ({ ...v, [key]: value }));
      clear();
    },
  });

  return (
    <Modal
      title={customer ? 'Edit customer' : 'New customer'}
      description={customer?.name}
      onSubmit={submit}
      onClose={onClose}
      busy={busy}
      error={problem?.message}
      actions={
        <>
          <button type="button" disabled={busy} onClick={onClose} className={plainButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy || unchanged} className={saveButton}>
            {customer ? (busy ? 'Saving…' : 'Save changes') : busy ? 'Adding…' : 'Add customer'}
          </button>
        </>
      }
    >
      <div>
        <TextField label="Name" {...field('name')} maxLength={CUSTOMER_NAME_MAX} data-autofocus />
        {renamed && <p className={cn('mt-1.5 text-xs', muted)}>Their orders will show the new name too.</p>}
      </div>
      <TextField
        label="Email"
        optional
        {...field('email')}
        maxLength={EMAIL_MAX}
        inputMode="email"
        spellCheck={false}
        placeholder="name@example.com"
      />
      <TextField label="Phone" optional {...field('phone')} type="tel" maxLength={PHONE_MAX} />
    </Modal>
  );
}

interface ProductDialogProps {
  product?: ProductOption | null;   // the one to change; none: a new product
  onSaved: (product: ProductOption) => void;
  onClose: () => void;
}

// A new product, or new details for one: a name, a SKU (its own: no two products can share one), and
// a price. A new price is for orders from now on: each order line keeps the price it was added at.
export function ProductDialog({ product, onSaved, onClose }: ProductDialogProps) {
  const [values, setValues] = useState({
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    price: product ? product.price.toFixed(2) : '',
  });
  const ids: Record<ProductField, string> = { name: useId(), sku: useId(), price: useId() };
  const { busy, problem, point, clear, save } = useFormSave(ids);

  const price = readPrice(values.price);
  const sku = values.sku.trim().toUpperCase();   // kept in capitals, as the API keeps it
  const name = values.name.trim();
  const unchanged = !!product && sku === product.sku && name === product.name && price === product.price;
  const repriced = !!product && price !== null && price !== product.price;
  const renamed = !!product && ((sku !== '' && sku !== product.sku) || (name !== '' && name !== product.name));

  function submit() {
    const found = checkProduct(sku, name, values.price);
    if (found) return point(found);
    if (unchanged) return onClose();
    const details: ProductDetails = { sku, name, price: price! };
    save(() => saveProduct(details, product?.id), onSaved, 'sku');
  }

  const field = (key: ProductField) => ({
    id: ids[key],
    value: values[key],
    invalid: problem?.field === key,
    onChange: (value: string) => {
      setValues(v => ({ ...v, [key]: value }));
      clear();
    },
  });

  return (
    <Modal
      title={product ? 'Edit product' : 'New product'}
      description={product && `${product.name} (${product.sku})`}
      onSubmit={submit}
      onClose={onClose}
      busy={busy}
      error={problem?.message}
      actions={
        <>
          <button type="button" disabled={busy} onClick={onClose} className={plainButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy || unchanged} className={saveButton}>
            {product ? (busy ? 'Saving…' : 'Save changes') : busy ? 'Adding…' : 'Add product'}
          </button>
        </>
      }
    >
      <TextField label="Name" {...field('name')} maxLength={PRODUCT_NAME_MAX} data-autofocus />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="SKU"
          {...field('sku')}
          maxLength={SKU_MAX}
          spellCheck={false}
          placeholder="WID-01"
          className="font-mono uppercase"
        />
        <TextField
          label="Price"
          {...field('price')}
          inputMode="decimal"
          placeholder="0.00"
          className="pl-7 tabular-nums"
          before={<span className={cn('pointer-events-none absolute inset-y-0 left-3 flex items-center', muted)}>£</span>}
        />
      </div>
      {product && (
        <p className={cn('text-xs', muted)} aria-live="polite">
          {repriced && `Was ${formatMoney(product.price)}. `}
          The price is for orders from now on: orders already placed keep the price they were sold at.
          {renamed && ' Every order with this product will show its new name and SKU.'}
        </p>
      )}
    </Modal>
  );
}

// A form's save, and what's wrong with it if anything. point: says what's wrong and puts the cursor in
// the box it's about. save: sends the request; turned down, the API's reason is pointed out, against
// `takenField` when it's a 409 (the name or SKU is another's).
function useFormSave<F extends string>(ids: Record<F, string>) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem<F> | null>(null);

  function point(found: Problem<F>) {
    setProblem(found);
    if (found.field) document.getElementById(ids[found.field])?.focus();
  }

  async function save<T>(request: () => Promise<T>, onSaved: (saved: T) => void, takenField: F) {
    setBusy(true);
    setProblem(null);
    try {
      onSaved(await request());
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      point({ field: e instanceof ApiError && e.status === 409 ? takenField : null, message });
    } finally {
      setBusy(false);
    }
  }

  return { busy, problem, point, clear: () => setProblem(null), save };
}

function checkCustomer({ name, email, phone }: CustomerDetails): Problem<CustomerField> | null {
  if (!name) return { field: 'name', message: 'A customer needs a name.' };
  if (email && !emailShape.test(email))
    return { field: 'email', message: 'That email address isn’t complete: one looks like name@example.com.' };
  if (phone) {
    const digits = phone.replace(/\D/g, '').length;
    if (!phoneShape.test(phone) || digits < 7 || digits > 15)
      return { field: 'phone', message: 'A phone number has 7 to 15 digits, and can have spaces, +, -, ( and ) too.' };
  }
  return null;
}

function checkProduct(sku: string, name: string, priceText: string): Problem<ProductField> | null {
  if (!name) return { field: 'name', message: 'A product needs a name.' };
  if (!sku) return { field: 'sku', message: 'A product needs a SKU.' };
  if (!skuShape.test(sku))
    return { field: 'sku', message: 'A SKU can have letters, digits, and - _ . / between them, with no spaces.' };

  const price = readPrice(priceText);
  const typed = priceText.replace(/[£,\s]/g, '');
  if (!typed) return { field: 'price', message: 'A product needs a price.' };
  if (price === null)
    return {
      field: 'price',
      message: /^\d*\.\d{3,}$/.test(typed)
        ? 'The price can only go down to pence: 2 decimal places at most.'
        : 'The price needs to be an amount in pounds, such as 4.50.',
    };
  if (price <= 0) return { field: 'price', message: 'The price needs to be more than £0.' };
  if (price > MAX_PRICE) return { field: 'price', message: `The price can be up to ${formatMoney(MAX_PRICE)}.` };
  return null;
}

// A price as typed, in pounds to the penny (a £ and thousands commas are fine), or null.
function readPrice(text: string) {
  const typed = text.replace(/[£,\s]/g, '');
  return /^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(typed) ? Number(typed) : null;
}

// What a box holds, trimmed; blank: null.
const clean = (text: string) => text.trim() || null;

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  invalid?: boolean;   // its value was turned down: a red border, and aria-invalid
  before?: ReactNode;  // something inside the box at its start, such as a £
  'data-autofocus'?: boolean;
}

// A labelled box. Its browser's own suggestions are off: they would offer the user's own details.
function TextField({ label, onChange, optional, invalid, before, className, ...input }: TextFieldProps) {
  return (
    <label className={labelClass}>
      {label}
      {optional && <span className={cn('font-normal', muted)}> (optional)</span>}
      <span className="relative mt-1 block">
        {before}
        <input
          type="text"
          autoComplete="off"
          aria-invalid={invalid || undefined}
          onChange={e => onChange(e.target.value)}
          className={cn(inputClass, 'mt-0', invalid && invalidInputClass, className)}
          {...input}
        />
      </span>
    </label>
  );
}
