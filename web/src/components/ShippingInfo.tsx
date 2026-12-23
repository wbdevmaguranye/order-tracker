import { useEffect, useId, useState } from 'react';
import { addressSearchAvailable, addressSearchKnown } from '../api/addresses';
import { setShippingAddress, setTracking } from '../api/orders';
import type { AddressInput, OrderDetail, PostcodePlace, TrackingInput } from '../api/types';
import { useOrderSave } from '../hooks/useOrderSave';
import { usePostcodePlace } from '../hooks/usePostcodePlace';
import { cn } from '../lib/cn';
import { inputClass, labelClass } from '../lib/forms';
import { addressInput, addressLines, CARRIERS, DEFAULT_COUNTRY, trackingPage, ukPostcode } from '../lib/shipping';
import { plainButton, saveButton } from '../lib/statusActions';
import { AddressFinder } from './AddressFinder';
import { CopyButton } from './CopyButton';
import { Field, FieldSection, FieldTable, Missing } from './FieldTable';
import { ExternalLinkIcon } from './icons';
import { Modal } from './Modal';
import { PostcodeHint } from './PostcodeHint';

interface ShippingInfoProps {
  order: OrderDetail;
  onChanged: (order: OrderDetail) => void;   // the order as the API has it after a save
  onStale: () => void;                       // someone changed the order meanwhile: fetch it again
}

const muted = 'text-gray-500 dark:text-gray-400';
const action = 'text-sm font-normal text-blue-600 hover:underline dark:text-blue-400';

// Where the order goes, and who's taking it there: the address, the carrier and the tracking number (a
// link to the carrier's page for the parcel), each changed in a modal. The API's rules say when
// (canEditAddress: until it ships, or after if none was given; canEditTracking: from picking on), and the
// page offers a change only then.
export function ShippingInfo({ order, onChanged, onStale }: ShippingInfoProps) {
  const [editing, setEditing] = useState<'address' | 'tracking' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);   // why the last save failed, once its modal has gone

  const address = order.shippingAddress;
  const hasTracking = !!(order.carrier || order.trackingNumber);

  // Ask now whether address search is set up, so the address modal knows when it opens.
  useEffect(() => {
    if (order.canEditAddress) void addressSearchAvailable();
  }, [order.canEditAddress]);

  function edit(part: 'address' | 'tracking') {
    setProblem(null);
    setEditing(part);
  }
  const formProps = {
    order,
    onSaved: (next: OrderDetail) => {
      setEditing(null);
      onChanged(next);
    },
    // Someone changed the order (shipped it, say) while the modal was open: close it, say why, and show
    // the order as it is now. Other errors stay in the modal, to correct and try again.
    onStale: (message: string) => {
      setEditing(null);
      setProblem(message);
      onStale();
    },
    onClose: () => setEditing(null),
  };

  const editTracking = order.canEditTracking && (
    <button type="button" onClick={() => edit('tracking')} className={action}>
      {hasTracking ? 'Change' : 'Add tracking'}
    </button>
  );

  return (
    <FieldSection title="Shipping">
      {problem && (
        <p role="alert" className="border-b border-gray-200 px-4 py-2.5 text-sm text-red-700 dark:border-gray-800 dark:text-red-300">
          {problem}
        </p>
      )}
      <FieldTable>
        <Field
          label="Deliver to"
          actions={
            <>
              {address && <CopyButton value={addressLines(address, order.customer).join('\n')} label="address" />}
              {order.canEditAddress && (
                <button type="button" onClick={() => edit('address')} className={action}>
                  {address ? 'Change' : 'Add address'}
                </button>
              )}
            </>
          }
        >
          {address ? (
            <address className="not-italic">
              {addressLines(address, order.customer).map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </address>
          ) : (
            <Missing>
              {order.status === 'New' || order.status === 'Picking'
                ? 'No address yet.'
                : order.status === 'Cancelled'
                  ? 'None was given.'
                  : 'None was recorded.'}
            </Missing>
          )}
        </Field>

        {hasTracking ? (
          <>
            <Field label="Carrier" actions={editTracking}>
              {order.carrier ?? <Missing>Not given</Missing>}
            </Field>
            <Field
              label="Tracking number"
              actions={order.trackingNumber && <CopyButton value={order.trackingNumber} label="tracking number" />}
            >
              {order.trackingNumber ? (
                <TrackingNumber carrier={order.carrier} number={order.trackingNumber} />
              ) : (
                <Missing>Not given</Missing>
              )}
            </Field>
          </>
        ) : (
          <Field label="Tracking" actions={editTracking}>
            <Missing>
              {order.status === 'New'
                ? 'Added once picking starts.'
                : order.status === 'Cancelled'
                  ? 'None.'
                  : order.status === 'Picking'
                    ? 'None yet.'
                    : 'None was given.'}
            </Missing>
          </Field>
        )}
      </FieldTable>

      {editing === 'address' && <AddressDialog {...formProps} />}
      {editing === 'tracking' && <TrackingDialog {...formProps} />}
    </FieldSection>
  );
}

// The tracking number: a link to the carrier's page for the parcel, opening in a new tab, when the carrier
// is one we know (lib/shipping); otherwise just the number.
function TrackingNumber({ carrier, number }: { carrier: string | null; number: string }) {
  const page = trackingPage(carrier, number);
  const text = <span className="font-mono text-xs break-all">{number}</span>;
  if (!page) return text;
  return (
    <a
      href={page}
      target="_blank"
      rel="noopener noreferrer"
      title={`Follow the parcel on ${carrier}’s site`}
      className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
    >
      {text}
      <ExternalLinkIcon className="size-3.5 shrink-0" />
      <span className="sr-only"> (opens {carrier}’s tracking page in a new tab)</span>
    </a>
  );
}

interface DialogProps {
  order: OrderDetail;
  onSaved: (order: OrderDetail) => void;
  onStale: (message: string) => void;
  onClose: () => void;
}

// Cancel, and the button that saves ("Saving…" meanwhile).
function DialogActions({ busy, saveLabel, onClose }: { busy: boolean; saveLabel: string; onClose: () => void }) {
  return (
    <>
      <button type="button" disabled={busy} onClick={onClose} className={plainButton}>
        Cancel
      </button>
      <button type="submit" disabled={busy} className={saveButton}>
        {busy ? 'Saving…' : saveLabel}
      </button>
    </>
  );
}

function AddressDialog({ order, onSaved, onStale, onClose }: DialogProps) {
  const saved = order.shippingAddress;
  const [values, setValues] = useState<AddressInput>(() => addressInput(saved));
  const { busy, error, save } = useOrderSave(onSaved, onStale);
  const hintId = useId();

  // The town (and the country, for Jersey, Guernsey and the Isle of Man) from the postcode, once one is
  // typed. A box can be filled when it's empty, or still has the saved address's or the last lookup's
  // value; never over what someone typed. A saved address's postcode goes with its saved town. A postcode
  // whose town can't be told empties the town box only of the last lookup's town, which was another's.
  const [postcodeTyped, setPostcodeTyped] = useState(false);
  const [filled, setFilled] = useState({ city: '', country: '' });
  const savedPostcode = saved && ukPostcode(saved.postcode);
  const townFor = (place: PostcodePlace) => (saved && place.postcode === savedPostcode ? saved.city : place.town);
  const lookup = usePostcodePlace(postcodeTyped ? values.postcode : '', place => {
    const replaceable = (box: string, ...others: (string | undefined)[]) => !box.trim() || others.includes(box);
    const town = townFor(place);
    const city = town
      ? town !== values.city && replaceable(values.city, filled.city, saved?.city) ? town : null
      : filled.city && values.city === filled.city ? '' : null;
    const country =
      place.country !== values.country && replaceable(values.country, DEFAULT_COUNTRY, filled.country, saved?.country)
        ? place.country
        : null;
    if (city === null && country === null) return;
    setFilled(f => ({ city: city ?? f.city, country: country ?? f.country }));
    setValues(v => ({ ...v, city: city ?? v.city, country: country ?? v.country }));
  });
  // Finding the address by postcode, when the API has it set up (undefined: not known yet).
  const [canSearch, setCanSearch] = useState<boolean | undefined>(addressSearchKnown);
  useEffect(() => {
    if (canSearch === undefined) void addressSearchAvailable().then(setCanSearch);
  }, [canSearch]);
  // A shipped order's address can be added, for the record, but not changed after.
  const shipped = order.status === 'Shipped' || order.status === 'Delivered';
  const field = (key: keyof AddressInput) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues(v => ({ ...v, [key]: e.target.value })),
    className: inputClass,
  });

  return (
    <Modal
      title={order.shippingAddress ? 'Change shipping address' : 'Add shipping address'}
      description={`Order ${order.id}, for ${order.customer}`}
      onSubmit={() => save(() => setShippingAddress(order.id, values))}
      onClose={onClose}
      busy={busy}
      error={error}
      size="lg"
      actions={<DialogActions busy={busy} saveLabel="Save address" onClose={onClose} />}
    >
      {shipped && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          This order has shipped, so the address can’t be changed once it’s saved.
        </p>
      )}
      {canSearch && (
        <AddressFinder
          initialPostcode={order.shippingAddress?.postcode ?? ''}
          onPick={a => setValues(v => ({ ...v, line1: a.line1, line2: a.line2 ?? '', city: a.city, postcode: a.postcode, country: a.country }))}
        />
      )}
      <label className={labelClass}>
        Name <span className={cn('font-normal', muted)}>(if not the customer)</span>
        <input {...field('name')} maxLength={100} placeholder={order.customer} autoComplete="shipping name" />
      </label>
      <label className={labelClass}>
        Address line 1
        <input {...field('line1')} required maxLength={100} autoComplete="shipping address-line1" data-autofocus />
      </label>
      <label className={labelClass}>
        Address line 2 <span className={cn('font-normal', muted)}>(optional)</span>
        <input {...field('line2')} maxLength={100} autoComplete="shipping address-line2" />
      </label>
      {/* The postcode before the town, which it fills in. */}
      <div>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelClass}>
            Postcode
            <input
              {...field('postcode')}
              onChange={e => {
                setPostcodeTyped(true);
                setValues(v => ({ ...v, postcode: e.target.value }));
              }}
              // "ls14ap" → "LS1 4AP" on the way out of the box.
              onBlur={() => {
                const tidy = ukPostcode(values.postcode);
                if (tidy && tidy !== values.postcode) setValues(v => ({ ...v, postcode: tidy }));
              }}
              required
              maxLength={12}
              autoComplete="shipping postal-code"
              aria-describedby={hintId}
            />
          </label>
          <label className={labelClass}>
            Town or city
            <input {...field('city')} required maxLength={60} autoComplete="shipping address-level2" />
          </label>
        </div>
        <PostcodeHint
          id={hintId}
          lookup={lookup}
          town={lookup.state === 'found' ? townFor(lookup.place) : null}
          city={values.city}
          country={values.country}
          filled={filled}
          onUse={town => {
            setValues(v => ({ ...v, city: town }));
            setFilled(f => ({ ...f, city: town }));
          }}
        />
      </div>
      <label className={labelClass}>
        Country
        <input {...field('country')} required maxLength={60} autoComplete="shipping country-name" />
      </label>
    </Modal>
  );
}

function TrackingDialog({ order, onSaved, onStale, onClose }: DialogProps) {
  const [values, setValues] = useState<TrackingInput>({
    carrier: order.carrier ?? '',
    trackingNumber: order.trackingNumber ?? '',
  });
  const { busy, error, save } = useOrderSave(onSaved, onStale);
  const carriersId = useId();
  const had = !!(order.carrier || order.trackingNumber);

  return (
    <Modal
      title={had ? 'Change tracking' : 'Add tracking'}
      description={`Order ${order.id}, for ${order.customer}`}
      onSubmit={() => save(() => setTracking(order.id, values))}
      onClose={onClose}
      busy={busy}
      error={error}
      actions={<DialogActions busy={busy} saveLabel="Save tracking" onClose={onClose} />}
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
          data-autofocus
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
    </Modal>
  );
}
