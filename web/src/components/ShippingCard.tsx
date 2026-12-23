import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '../api/http';
import { setShippingAddress, setTracking } from '../api/orders';
import type { AddressInput, OrderDetail, TrackingInput } from '../api/types';
import { card, cardHeading } from '../lib/cards';
import { cn } from '../lib/cn';
import { inputClass, labelClass } from '../lib/forms';
import { addressInput, addressLines, CARRIERS } from '../lib/shipping';
import { plainButton, saveButton } from '../lib/statusActions';
import { CopyButton } from './CopyButton';

interface ShippingCardProps {
  order: OrderDetail;
  onChanged: (order: OrderDetail) => void;   // the order as the API has it after a save
  onStale: () => void;                       // someone changed the order meanwhile: fetch it again
}

const muted = 'text-gray-500 dark:text-gray-400';
const action = 'text-sm text-blue-600 hover:underline dark:text-blue-400';

// Where the order goes, and who's taking it there: the address and the carrier's tracking number, each
// changed in place. The API's rules say when (canEditAddress: until it ships, or after if none was given;
// canEditTracking: from picking on), and the page offers a change only then.
export function ShippingCard({ order, onChanged, onStale }: ShippingCardProps) {
  const [editing, setEditing] = useState<'address' | 'tracking' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);   // why the last save failed, when the form has gone

  const address = order.shippingAddress;
  const hasTracking = !!(order.carrier || order.trackingNumber);

  function edit(part: 'address' | 'tracking') {
    setProblem(null);
    setEditing(part);
  }
  function saved(next: OrderDetail) {
    setEditing(null);
    onChanged(next);
  }
  // Someone changed the order (shipped it, say) while the form was open: close the form, say why, and
  // show the order as it is now. Other errors stay in the form, to correct and try again.
  function stale(message: string) {
    setEditing(null);
    setProblem(message);
    onStale();
  }

  return (
    <section className={card}>
      <h2 className={cn(cardHeading, 'font-medium')}>Shipping</h2>
      {problem && (
        <p role="alert" className="border-b border-gray-200 px-4 py-2.5 text-sm text-red-700 dark:border-gray-800 dark:text-red-300">
          {problem}
        </p>
      )}

      <div className="divide-y divide-gray-200 dark:divide-gray-800">
        <Part
          title="Deliver to"
          actions={
            editing !== 'address' && (
              <>
                {address && <CopyButton value={addressLines(address, order.customer).join('\n')} label="address" />}
                {order.canEditAddress && (
                  <button type="button" onClick={() => edit('address')} className={action}>
                    {address ? 'Change' : 'Add address'}
                  </button>
                )}
              </>
            )
          }
        >
          {editing === 'address' ? (
            <AddressForm order={order} onSaved={saved} onStale={stale} onCancel={() => setEditing(null)} />
          ) : address ? (
            <address className="text-sm leading-6 not-italic">
              {addressLines(address, order.customer).map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </address>
          ) : (
            <p className={cn('text-sm', muted)}>
              {order.status === 'New' || order.status === 'Picking'
                ? 'No address yet.'
                : order.status === 'Cancelled'
                  ? 'None was given.'
                  : 'None was recorded.'}
            </p>
          )}
        </Part>

        <Part
          title="Tracking"
          actions={
            editing !== 'tracking' &&
            order.canEditTracking && (
              <button type="button" onClick={() => edit('tracking')} className={action}>
                {hasTracking ? 'Change' : 'Add tracking'}
              </button>
            )
          }
        >
          {editing === 'tracking' ? (
            <TrackingForm order={order} onSaved={saved} onStale={stale} onCancel={() => setEditing(null)} />
          ) : hasTracking ? (
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className={muted}>Carrier</dt>
                <dd className="font-medium">{order.carrier ?? <span className={cn('font-normal', muted)}>Not given</span>}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className={muted}>Tracking number</dt>
                <dd className="flex min-w-0 items-center gap-1 font-medium">
                  {order.trackingNumber ? (
                    <>
                      <span className="truncate font-mono text-xs">{order.trackingNumber}</span>
                      <CopyButton value={order.trackingNumber} label="tracking number" />
                    </>
                  ) : (
                    <span className={cn('font-normal', muted)}>Not given</span>
                  )}
                </dd>
              </div>
            </dl>
          ) : (
            <p className={cn('text-sm', muted)}>
              {order.status === 'New'
                ? 'Added once picking starts.'
                : order.status === 'Cancelled'
                  ? 'None.'
                  : order.status === 'Picking'
                    ? 'None yet.'
                    : 'None was given.'}
            </p>
          )}
        </Part>
      </div>
    </section>
  );
}

// One part of the card: its name and actions on a line, then what it holds.
function Part({ title, actions, children }: { title: string; actions: ReactNode; children: ReactNode }) {
  return (
    <div className="p-4">
      <div className="mb-2 flex min-h-6 items-center justify-between gap-4">
        <h3 className={cn('text-sm', muted)}>{title}</h3>
        <div className="flex items-center gap-2">{actions}</div>
      </div>
      {children}
    </div>
  );
}

interface FormProps {
  order: OrderDetail;
  onSaved: (order: OrderDetail) => void;
  onStale: (message: string) => void;
  onCancel: () => void;
}

// Saves with `request`, and keeps any error to show in the form, unless the order changed meanwhile.
function useSave(onSaved: (order: OrderDetail) => void, onStale: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(request: () => Promise<OrderDetail>) {
    setBusy(true);
    setError(null);
    try {
      onSaved(await request());
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (e instanceof ApiError && e.status === 409) onStale(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, save };
}

function AddressForm({ order, onSaved, onStale, onCancel }: FormProps) {
  const [values, setValues] = useState<AddressInput>(() => addressInput(order.shippingAddress));
  const { busy, error, save } = useSave(onSaved, onStale);
  // A shipped order's address can be added, for the record, but not changed after.
  const shipped = order.status === 'Shipped' || order.status === 'Delivered';
  const field = (key: keyof AddressInput) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues(v => ({ ...v, [key]: e.target.value })),
    className: inputClass,
  });

  return (
    <EditForm
      onSubmit={() => save(() => setShippingAddress(order.id, values))}
      onCancel={onCancel}
      busy={busy}
      error={error}
      saveLabel="Save address"
    >
      {shipped && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          This order has shipped, so the address can’t be changed once it’s saved.
        </p>
      )}
      <label className={labelClass}>
        Name <span className={cn('font-normal', muted)}>(if not the customer)</span>
        <input {...field('name')} maxLength={100} placeholder={order.customer} autoComplete="shipping name" />
      </label>
      <label className={labelClass}>
        Address line 1
        <input {...field('line1')} required maxLength={100} autoComplete="shipping address-line1" autoFocus />
      </label>
      <label className={labelClass}>
        Address line 2 <span className={cn('font-normal', muted)}>(optional)</span>
        <input {...field('line2')} maxLength={100} autoComplete="shipping address-line2" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          Town or city
          <input {...field('city')} required maxLength={60} autoComplete="shipping address-level2" />
        </label>
        <label className={labelClass}>
          Postcode
          <input {...field('postcode')} required maxLength={12} autoComplete="shipping postal-code" />
        </label>
      </div>
      <label className={labelClass}>
        Country
        <input {...field('country')} required maxLength={60} autoComplete="shipping country-name" />
      </label>
    </EditForm>
  );
}

function TrackingForm({ order, onSaved, onStale, onCancel }: FormProps) {
  const [values, setValues] = useState<TrackingInput>({
    carrier: order.carrier ?? '',
    trackingNumber: order.trackingNumber ?? '',
  });
  const { busy, error, save } = useSave(onSaved, onStale);
  const carriersId = useId();
  const had = !!(order.carrier || order.trackingNumber);

  return (
    <EditForm
      onSubmit={() => save(() => setTracking(order.id, values))}
      onCancel={onCancel}
      busy={busy}
      error={error}
      saveLabel="Save tracking"
    >
      <label className={labelClass}>
        Carrier
        <input
          value={values.carrier}
          onChange={e => setValues(v => ({ ...v, carrier: e.target.value }))}
          list={carriersId}
          maxLength={40}
          placeholder="For example: Royal Mail"
          className={inputClass}
          autoFocus
        />
        <datalist id={carriersId}>
          {CARRIERS.map(c => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className={labelClass}>
        Tracking number
        <input
          value={values.trackingNumber}
          onChange={e => setValues(v => ({ ...v, trackingNumber: e.target.value }))}
          maxLength={60}
          className={inputClass}
        />
      </label>
      {had && <p className={cn('text-xs', muted)}>Clear both boxes to remove them.</p>}
    </EditForm>
  );
}

interface EditFormProps {
  onSubmit: () => void;
  onCancel: () => void;
  busy: boolean;
  error: string | null;
  saveLabel: string;
  children: ReactNode;
}

// A form in the card: its boxes, any error, then Cancel and Save. Escape cancels.
function EditForm({ onSubmit, onCancel, busy, error, saveLabel, children }: EditFormProps) {
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
      onKeyDown={e => {
        if (e.key === 'Escape' && !busy) onCancel();
      }}
      className="space-y-3"
    >
      {children}
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" disabled={busy} onClick={onCancel} className={plainButton}>
          Cancel
        </button>
        <button type="submit" disabled={busy} className={saveButton}>
          {busy ? 'Saving…' : saveLabel}
        </button>
      </div>
    </form>
  );
}
