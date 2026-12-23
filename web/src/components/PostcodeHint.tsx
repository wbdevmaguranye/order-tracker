import type { ReactNode } from 'react';
import type { PostcodeLookup } from '../hooks/usePostcodePlace';
import { cn } from '../lib/cn';

const muted = 'text-gray-500 dark:text-gray-400';
const warn = 'text-amber-700 dark:text-amber-300';
const YEAR = new Date().getFullYear();

interface PostcodeHintProps {
  id: string;                                   // for the postcode box's aria-describedby
  lookup: PostcodeLookup;
  town: string | null;                          // the town that goes with the looked-up postcode
  city: string;                                 // what the town box says now
  country: string;                              // and the country box
  filled: { city: string; country: string };    // what the lookup put in those boxes
  onUse: (town: string) => void;                // put the postcode's town in the town box
}

// Under the postcode and town boxes: what the postcode lookup did or found, and the credit its data needs.
// Nothing while a postcode is part-typed, or when the town box already had the postcode's town.
export function PostcodeHint({ id, lookup, town, city, country, filled, onUse }: PostcodeHintProps) {
  return (
    <div id={id} aria-live="polite" className="mt-1.5 space-y-1 text-xs empty:mt-0">
      {hint()}
    </div>
  );

  function hint(): ReactNode {
    if (lookup.state === 'looking') return <p className={muted}>Looking up {lookup.postcode}…</p>;
    if (lookup.state === 'problem') return <p className={lookup.notFound ? warn : muted}>{lookup.message}</p>;
    if (lookup.state !== 'found') return null;

    // Jersey, Guernsey and the Isle of Man aren't in the UK: worth saying when the country box changed.
    const { place } = lookup;
    const countrySet =
      place.country !== 'United Kingdom' && country === place.country && filled.country === place.country
        ? `Country set to ${place.country}. `
        : '';
    // No town from the postcode: say to type one, unless one's there (typed, or the saved address's).
    if (!town) return city.trim() ? countrySet && <p className={muted}>{countrySet}</p> : <p className={muted}>{countrySet}{place.note}</p>;

    const same = city.trim().toLowerCase() === town.toLowerCase();
    if (same && city === filled.city)
      return (
        <>
          <p className={muted}>{countrySet}Town filled in from the postcode.</p>
          <Credit />
        </>
      );
    if (same) return countrySet && <p className={muted}>{countrySet}</p>;
    // A town was typed that isn't the postcode's: leave it, and offer the postcode's.
    return (
      <>
        <p className={muted}>
          {countrySet}The postcode’s town is {town}.{' '}
          <button type="button" onClick={() => onUse(town)} className="text-blue-600 hover:underline dark:text-blue-400">
            Use {town}
          </button>
        </p>
        <Credit />
      </>
    );
  }
}

// The open data's licence asks for this wherever it's shown.
function Credit() {
  return (
    <p className={cn('text-[11px] leading-4', muted)}>
      Town from postcodes.io. Contains OS data © Crown copyright and database right {YEAR}. Contains Royal Mail
      data © Royal Mail copyright and database right {YEAR}. Contains National Statistics data © Crown copyright
      and database right {YEAR}.
    </p>
  );
}
