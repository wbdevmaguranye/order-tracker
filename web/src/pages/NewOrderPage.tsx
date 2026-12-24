import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { findCustomers } from '../api/customers';
import { placeOrder } from '../api/orders';
import { findProducts } from '../api/products';
import type { AddressInput, ProductOption } from '../api/types';
import { AddressFields } from '../components/AddressFields';
import { CommandBar, commandButton, commandIcon } from '../components/CommandBar';
import { CheckIcon, PlusIcon, TrashIcon } from '../components/icons';
import { Breadcrumb, type Crumb } from '../components/Breadcrumb';
import { STSearchSelect, type SelectOption } from '../components/STSearchSelect';
import { crumbsAbove, readBackTo } from '../hooks/useBackTo';
import { card, tableHead } from '../lib/cards';
import { cn } from '../lib/cn';
import { formatCount, formatCountOf, formatMoney } from '../lib/format';
import { inputClass } from '../lib/forms';
import { badQuantity, MAX_NEW_ORDER_LINES, MAX_QUANTITY, readQuantity } from '../lib/lines';
import { orderPath } from '../lib/paths';
import { addressInput } from '../lib/shipping';
import { plainButton, saveButton } from '../lib/statusActions';
import { emptyDraft, isEmptyDraft, useUiStore, type OrderDraft } from '../stores/uiStore';

const muted = 'text-gray-500 dark:text-gray-400';
const problemText = 'text-sm text-red-700 dark:text-red-300';

// What's stopping the order being placed, by section of the page.
interface Problems {
  customer?: string;
  lines?: string;
  address?: string;
}

// The parts an address can't do without, and their names in a sentence (the API's AddressRequest).
const ADDRESS_NEEDS: [keyof AddressInput, string][] = [
  ['line1', 'first line'],
  ['city', 'town or city'],
  ['postcode', 'postcode'],
  ['country', 'country'],
];

// An address is being given once something's typed in it: the country box starts filled in, so it
// doesn't count. One left blank is no address (it can be added later).
const givesAddress = (a: AddressInput | null): a is AddressInput =>
  !!a && (['name', 'line1', 'line2', 'city', 'postcode'] as const).some(k => a[k].trim());

const listed = (parts: string[]) => (parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

function problemsWith(draft: OrderDraft): Problems {
  const problems: Problems = {};
  if (!draft.customer) problems.customer = 'Choose who the order is for.';
  if (draft.lines.length === 0) problems.lines = 'Add at least one product.';
  else if (draft.lines.length > MAX_NEW_ORDER_LINES) problems.lines = `An order can have up to ${MAX_NEW_ORDER_LINES} lines.`;
  else if (draft.lines.some(l => readQuantity(l.quantity) === null)) problems.lines = `Check the quantities in red. ${badQuantity}`;
  if (givesAddress(draft.address)) {
    const missing = ADDRESS_NEEDS.filter(([k]) => !draft.address![k].trim()).map(([, name]) => name);
    if (missing.length > 0) problems.address = `The address needs a ${listed(missing)}, or remove it to add it later.`;
  }
  return problems;
}

// A new order: who it's for, what's in it, and where it goes (or that's left for later). The draft is
// kept in the UI store, so it survives a visit to another page. Placing it opens the new order's page,
// in place of this one: Back goes to the list it was started from.
export function NewOrderPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const back = readBackTo(state);
  const formId = useId();

  const draft = useUiStore(s => s.orderDraft);
  const setDraft = useUiStore(s => s.setOrderDraft);
  const empty = isEmptyDraft(draft);
  // Coming back to an order part-written: say so, as the page doesn't start blank.
  const [resumed, setResumed] = useState(() => !isEmptyDraft(useUiStore.getState().orderDraft));

  const [tried, setTried] = useState(false);   // Place order was pressed: from then on, show what's missing
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);   // why the API turned it down
  const [lineNote, setLineNote] = useState<string | null>(null);   // what adding the last product did
  // The draft just discarded, for Undo. Gone once a new one's begun.
  const [discarded, setDiscarded] = useState<OrderDraft | null>(null);
  if (discarded && !empty) setDiscarded(null);

  const problems = tried ? problemsWith(draft) : {};
  const counted = draft.lines.map(l => ({ ...l, qty: readQuantity(l.quantity) }));
  const units = counted.reduce((n, l) => n + (l.qty ?? 0), 0);
  const total = counted.reduce((n, l) => n + (l.qty ?? 0) * l.price, 0);

  // Where the cursor goes after the next render: a line's quantity box once it's added, the address's
  // first box once it's shown.
  const customerBox = useRef<HTMLDivElement>(null);
  const productBox = useRef<HTMLDivElement>(null);
  const linesBox = useRef<HTMLTableElement>(null);
  const addressBox = useRef<HTMLDivElement>(null);
  const focusNext = useRef<(() => HTMLElement | null | undefined) | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current()?.focus();
    focusNext.current = null;
  });
  const inputIn = (box: RefObject<HTMLElement | null>, selector = 'input') => box.current?.querySelector<HTMLElement>(selector);

  // A reload or closing the tab would lose the draft: the browser asks first.
  useEffect(() => {
    if (empty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [empty]);

  function update(change: (d: OrderDraft) => OrderDraft) {
    setDraft(change);
    setFailed(null);
  }

  async function loadCustomers(search: string): Promise<SelectOption[]> {
    const customers = await findCustomers({ search });
    return customers.map(c => ({ value: String(c.id), label: c.name }));
  }

  // The products the search has found, by id: the pick list's options carry only an id and a label.
  const found = useRef(new Map<string, ProductOption>());
  async function loadProducts(search: string): Promise<SelectOption[]> {
    const products = await findProducts({ search });
    for (const p of products) found.current.set(String(p.id), p);
    const onOrder = new Set(draft.lines.map(l => l.productId));
    return products.map(p => ({
      value: String(p.id),
      label: p.name,
      hint: `${p.sku}, ${formatMoney(p.price)}${onOrder.has(p.id) ? ', on the order' : ''}`,
    }));
  }

  // A product picked: a line for it, with the cursor in its quantity box to say how many. One already on
  // the order goes up by one instead (a product is on a new order once).
  function addProduct(option: SelectOption | undefined) {
    const p = option && found.current.get(option.value);
    if (!p) return;
    const line = draft.lines.find(l => l.productId === p.id);
    update(d => ({
      ...d,
      lines: line
        ? d.lines.map(l => (l.productId === p.id ? { ...l, quantity: String(Math.min((readQuantity(l.quantity) ?? 0) + 1, MAX_QUANTITY)) } : l))
        : [...d.lines, { productId: p.id, name: p.name, sku: p.sku, price: p.price, quantity: '1' }],
    }));
    setLineNote(line ? `${p.name} was already on the order: its quantity went up by 1.` : null);
    focusNext.current = () => inputIn(linesBox, `input[data-product="${p.id}"]`);
  }

  function removeLine(productId: number) {
    update(d => ({ ...d, lines: d.lines.filter(l => l.productId !== productId) }));
    setLineNote(null);
    focusNext.current = () => inputIn(productBox);
  }

  // Enter in a quantity box goes back to the product search, for the next product; anywhere else in the
  // form it does nothing, so an order is only placed with Place order.
  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    if (e.target.dataset.product) inputIn(productBox)?.focus();
  }

  async function submit() {
    setTried(true);
    const found = problemsWith(draft);
    const first = found.customer
      ? inputIn(customerBox)
      : found.lines
        ? draft.lines.length === 0
          ? inputIn(productBox)
          : (inputIn(linesBox, 'input[aria-invalid="true"]') ?? inputIn(productBox))
        : found.address
          ? inputIn(addressBox, 'input:invalid')
          : null;
    if (found.customer || found.lines || found.address) return first?.focus();

    setBusy(true);
    setFailed(null);
    try {
      const { id } = await placeOrder({
        customerId: draft.customer!.id,
        lines: draft.lines.map(l => ({ productId: l.productId, quantity: readQuantity(l.quantity)! })),
        shippingAddress: givesAddress(draft.address) ? draft.address : undefined,
      });
      setDraft(() => emptyDraft);
      navigate(orderPath(id), { replace: true, state: back && { backTo: back } });
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'The order couldn’t be placed.');
      setBusy(false);
    }
  }

  function discard() {
    setDiscarded(draft);
    setDraft(() => emptyDraft);
    setTried(false);
    setFailed(null);
    setLineNote(null);
    setResumed(false);
  }

  const crumbs: Crumb[] = [
    ...crumbsAbove(back),
    { label: 'New order' },
  ];

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">New order</h1>
      <CommandBar inline heading={<Breadcrumb crumbs={crumbs} />} className="mb-1">
        <button type="submit" form={formId} disabled={busy} className={commandButton}>
          <CheckIcon className={cn(commandIcon, 'text-green-600 dark:text-green-400')} />
          {busy ? 'Placing…' : 'Place order'}
        </button>
        <button
          type="button"
          onClick={discard}
          disabled={busy || empty}
          title={empty ? 'Nothing to discard yet' : 'Clear this order and start again'}
          className={commandButton}
        >
          <TrashIcon className={commandIcon} />
          Discard
        </button>
      </CommandBar>

      {discarded ? (
        <Notice>
          Order discarded.{' '}
          <button
            type="button"
            onClick={() => {
              setDraft(() => discarded);
              setDiscarded(null);
            }}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Undo
          </button>
        </Notice>
      ) : (
        resumed && !empty && <Notice>This is the order you started earlier, as you left it.</Notice>
      )}

      {/* One form in one box: a row for each part, its name on the left, lines between them, and Place order
          at the foot. */}
      <form
        id={formId}
        noValidate
        onSubmit={e => {
          e.preventDefault();
          void submit();
        }}
        onKeyDown={onKeyDown}
        className={cn(card, 'max-w-4xl divide-y divide-gray-200 dark:divide-gray-800')}
      >
        <FormRow label="Customer">
          <div>
            <div ref={customerBox} className="max-w-md">
              <STSearchSelect
                label="Customer"
                placeholder="Search by name"
                tall
                selected={draft.customer ? [{ value: String(draft.customer.id), label: draft.customer.name }] : []}
                onChange={chosen => {
                  const c = chosen[0];
                  update(d => ({ ...d, customer: c ? { id: Number(c.value), name: c.label } : null }));
                  // Chosen: on to what they're ordering, unless that's begun.
                  if (c && draft.lines.length === 0) focusNext.current = () => inputIn(productBox);
                }}
                loadOptions={loadCustomers}
                maxChips={1}
                single
              />
            </div>
            {problems.customer && <p className={cn('mt-2', problemText)}>{problems.customer}</p>}
          </div>
        </FormRow>

        <FormRow label="Products" count={draft.lines.length}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div ref={productBox} className="w-full max-w-md">
              <STSearchSelect
                label="Add a product"
                placeholder="Add a product: search by name or SKU"
                tall
                selected={[]}
                onChange={chosen => addProduct(chosen[0])}
                loadOptions={loadProducts}
                single
              />
            </div>
            <p aria-live="polite" className={cn('text-sm', muted)}>
              {lineNote ?? 'Each line keeps today’s price.'}
            </p>
          </div>
          {/* The lines, framed: a table in the form, not a part of its own. */}
          <div className="mt-3 overflow-x-auto rounded-md border border-gray-200 dark:border-gray-800">
            <table ref={linesBox} className="min-w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className="px-4 py-2 font-medium">Product</th>
                  <th className="px-4 py-2 font-medium">SKU</th>
                  <th className="w-32 px-4 py-2 text-right font-medium">Qty</th>
                  <th className="px-4 py-2 text-right font-medium">Unit price</th>
                  <th className="px-4 py-2 text-right font-medium">Line total</th>
                  <th className="w-px py-2 pr-3 pl-2">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {counted.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={cn('px-4 py-6 text-center', muted)}>
                      No products yet. Search for one above to add it.
                    </td>
                  </tr>
                ) : (
                  counted.map(line => {
                    const bad = line.qty === null && (tried || line.quantity.trim() !== '');
                    return (
                      <tr key={line.productId}>
                        <td className="px-4 py-2">{line.name}</td>
                        <td className={cn('px-4 py-2 font-mono text-xs', muted)}>{line.sku}</td>
                        <td className="px-4 py-1.5 text-right">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={MAX_QUANTITY}
                            step={1}
                            value={line.quantity}
                            onChange={e =>
                              update(d => ({
                                ...d,
                                lines: d.lines.map(l => (l.productId === line.productId ? { ...l, quantity: e.target.value } : l)),
                              }))
                            }
                            onFocus={e => e.target.select()}
                            aria-label={`Quantity of ${line.name}`}
                            aria-invalid={bad}
                            data-product={line.productId}
                            className={cn(
                              inputClass,
                              'mt-0 ml-auto w-24 py-1.5 text-right tabular-nums',
                              bad && 'border-red-500 focus:border-red-500 focus:ring-red-500/30 dark:border-red-400',
                            )}
                          />
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.price)}</td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {line.qty === null ? <span className={muted}>–</span> : formatMoney(line.qty * line.price)}
                        </td>
                        <td className="py-1 pr-3 pl-2">
                          <button
                            type="button"
                            onClick={() => removeLine(line.productId)}
                            aria-label={`Remove ${line.name}`}
                            title="Remove line"
                            className="inline-flex size-7 items-center justify-center rounded-md text-gray-500 hover:bg-red-50 hover:text-red-700 dark:text-gray-400 dark:hover:bg-red-500/15 dark:hover:text-red-300"
                          >
                            <TrashIcon className="size-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {counted.length > 0 && (
                <tfoot className="border-t border-gray-200 font-medium dark:border-gray-800">
                  <tr>
                    <td colSpan={2} className="px-4 py-3">
                      Total
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums" title="Units">
                      {formatCount(units)}
                    </td>
                    <td />
                    <td className="px-4 py-3 text-right tabular-nums">{formatMoney(total)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {problems.lines && <p className={cn('mt-2', problemText)}>{problems.lines}</p>}
        </FormRow>

        <FormRow label="Ship to">
          {draft.address ? (
            <div ref={addressBox} className="max-w-lg space-y-4 text-sm">
              <AddressFields
                values={draft.address}
                setValues={change => update(d => ({ ...d, address: change(d.address ?? addressInput(null)) }))}
                customer={draft.customer?.name ?? 'The customer'}
              />
              {problems.address && <p className={problemText}>{problems.address}</p>}
              <button
                type="button"
                onClick={() => update(d => ({ ...d, address: null }))}
                className="text-sm text-blue-600 hover:underline dark:text-blue-400"
              >
                Remove address
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button
                type="button"
                onClick={() => {
                  update(d => ({ ...d, address: addressInput(null) }));
                  focusNext.current = () => inputIn(addressBox, '[data-autofocus]');
                }}
                className={cn(plainButton, 'inline-flex items-center gap-1.5 py-1')}
              >
                <PlusIcon className="size-4" aria-hidden />
                Add address
              </button>
              <p className={cn('text-sm', muted)}>Optional. It can also be added after the order’s placed, until it ships.</p>
            </div>
          )}
        </FormRow>

        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 px-4 py-3">
          {failed && (
            <p role="alert" className={cn('mr-auto', problemText)}>
              {failed}
            </p>
          )}
          <p className={cn('text-sm', muted)} aria-live="polite">
            {counted.length === 0
              ? 'Nothing in it yet'
              : `${formatCountOf(counted.length, 'line', 'lines')}, ${formatCountOf(units, 'unit', 'units')}, ${formatMoney(total)}`}
          </p>
          <button type="submit" disabled={busy} className={saveButton}>
            {busy ? 'Placing…' : 'Place order'}
          </button>
        </div>
      </form>
    </div>
  );
}

// A part of the form: its name on the left (with how many things are in it), what to fill in on the right.
// On a narrow screen the name goes above. sm:pt-1.5: the name level with the middle of the first box.
function FormRow({ label, count, children }: { label: string; count?: number; children: ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-2 px-4 py-4 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <h2 className="text-sm font-semibold sm:pt-2">
        {label}
        {!!count && <span className={cn('ml-1.5 font-normal tabular-nums', muted)}>{formatCount(count)}</span>}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

// A line under the command bar: what the page did, or what it's showing.
function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
      {children}
    </p>
  );
}
