import { http } from './http';
import type { AddressSearch } from './types';

// Whether the API can search addresses (it needs an OS Places key): asked once a page load, and taken as
// no if the API can't be asked.
let available: Promise<boolean> | undefined;
let known: boolean | undefined;

export function addressSearchAvailable() {
  available ??= http.get<{ available: boolean }>('/addresses/search-status').then(
    ({ data }) => (known = data.available),
    () => (known = false),
  );
  return available;
}

// The answer, once it has come; undefined until then.
export const addressSearchKnown = () => known;

// The addresses at a whole UK postcode, from Ordnance Survey.
export async function findAddresses(postcode: string) {
  const { data } = await http.get<AddressSearch>('/addresses', { params: { postcode } });
  return data;
}
