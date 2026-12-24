import { useEffect, useId, useRef, useState } from 'react';
import { findAddresses } from '../api/addresses';
import type { AddressOption, AddressSearch } from '../api/types';
import { cn } from '../lib/cn';
import { formatCount } from '../lib/format';
import { inputClass, labelClass } from '../lib/forms';
import { ukPostcode } from '../lib/shipping';
import { plainButton } from '../lib/statusActions';
import { STSearchSelect } from './STSearchSelect';

const muted = 'text-gray-500 dark:text-gray-400';
// For the copyright lines OS and Royal Mail ask for, under their addresses.
const YEAR = new Date().getFullYear();
const notAPostcode = 'That isn’t a whole UK postcode. One looks like LS1 4AP.';

interface AddressFinderProps {
  initialPostcode: string;                    // the address's postcode now, if it has one
  onPick: (address: AddressOption) => void;   // fills in the address form's boxes
}

// Finds the address from its postcode: type the postcode, Find address, then pick from the addresses
// there (typing narrows them: a house number, a flat). Picking fills in the address boxes under it, to
// check and change; they can still be typed into by hand. Ordnance Survey's data, via the API.
export function AddressFinder({ initialPostcode, onPick }: AddressFinderProps) {
  const inputId = useId();
  const [postcode, setPostcode] = useState(initialPostcode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<AddressSearch | null>(null);
  const [picked, setPicked] = useState<AddressOption | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Found some: the cursor goes to the list of them, which opens.
  useEffect(() => {
    if (found?.addresses.length) pickerRef.current?.querySelector('input')?.focus();
  }, [found]);

  async function find() {
    const normalised = ukPostcode(postcode);
    if (!normalised) return setError(notAPostcode);
    setBusy(true);
    setError(null);
    setFound(null);
    setPicked(null);
    try {
      const result = await findAddresses(normalised);
      setPostcode(result.postcode);
      setFound(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const options = found?.addresses.map(a => ({ value: a.id, label: a.label })) ?? [];

  return (
    <div className="rounded-md border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-950/40">
      <label htmlFor={inputId} className={labelClass}>
        Find the address by postcode
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={inputId}
          value={postcode}
          onChange={e => setPostcode(e.target.value)}
          onKeyDown={e => {
            // Enter finds, rather than saving the address form round it.
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!busy) void find();
            }
          }}
          maxLength={10}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="LS1 4AP"
          className={cn(inputClass, 'mt-0 w-36 uppercase placeholder:normal-case')}
          data-autofocus
        />
        <button type="button" onClick={() => void find()} disabled={busy} className={cn(plainButton, 'py-2')}>
          {busy ? 'Finding…' : 'Find address'}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {found && found.addresses.length === 0 && (
        <p role="status" className={cn('mt-2 text-sm', muted)}>
          No addresses at {found.postcode}. Check the postcode, or type the address below.
        </p>
      )}

      {found && found.addresses.length > 0 && (
        <>
          <div ref={pickerRef} className="mt-2">
            <STSearchSelect
              label={`Addresses at ${found.postcode}`}
              placeholder={`Choose from ${formatCount(found.addresses.length)} addresses at ${found.postcode}`}
              options={options}
              selected={picked ? [{ value: picked.id, label: picked.label }] : []}
              onChange={chosen => {
                const address = found.addresses.find(a => a.id === chosen[0]?.value) ?? null;
                setPicked(address);
                if (address) onPick(address);
              }}
              maxChips={1}
              single
              openOnFocus
              tall
            />
          </div>
          <p role="status" className={cn('mt-1.5 text-xs', muted)}>
            {picked
              ? 'Filled in below. Check it, and add a name if it’s for someone other than the customer.'
              : found.totalCount > found.addresses.length
                ? `These are the first ${formatCount(found.addresses.length)} of ${formatCount(found.totalCount)}: type a house number or name to narrow them, or type the address below.`
                : 'Type a house number or name to narrow them.'}
          </p>
          <p className={cn('mt-1.5 text-[11px] leading-4', muted)}>
            Contains OS data © Crown copyright and database rights {YEAR}. Contains Royal Mail data © Royal Mail
            copyright and database right {YEAR}.
          </p>
        </>
      )}
    </div>
  );
}
