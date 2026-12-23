import { useId, useState } from 'react';
import type { Address, AddressInput, PostcodePlace } from '../api/types';
import { usePostcodePlace } from '../hooks/usePostcodePlace';
import { cn } from '../lib/cn';
import { inputClass, labelClass } from '../lib/forms';
import { DEFAULT_COUNTRY, ukPostcode } from '../lib/shipping';
import { PostcodeHint } from './PostcodeHint';

const muted = 'text-gray-500 dark:text-gray-400';

interface AddressFieldsProps {
  values: AddressInput;
  setValues: (update: (values: AddressInput) => AddressInput) => void;
  saved?: Address | null;   // the address as it was saved, when it's one being changed
  customer: string;         // who it's for unless it names someone: the Name box's placeholder
}

// An address's boxes, one under another: who it's for, the street lines, the postcode and town side by
// side (the postcode first, as it fills in the town), and the country. In the address modal and on the
// new order page. The first line has data-autofocus, for a modal or page to put the cursor there.
export function AddressFields({ values, setValues, saved, customer }: AddressFieldsProps) {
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

  const field = (key: keyof AddressInput) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues(v => ({ ...v, [key]: e.target.value })),
    className: inputClass,
  });

  return (
    <>
      <label className={labelClass}>
        Name <span className={cn('font-normal', muted)}>(if not the customer)</span>
        <input {...field('name')} maxLength={100} placeholder={customer} autoComplete="shipping name" />
      </label>
      <label className={labelClass}>
        Address line 1
        <input {...field('line1')} required maxLength={100} autoComplete="shipping address-line1" data-autofocus />
      </label>
      <label className={labelClass}>
        Address line 2 <span className={cn('font-normal', muted)}>(optional)</span>
        <input {...field('line2')} maxLength={100} autoComplete="shipping address-line2" />
      </label>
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
    </>
  );
}
