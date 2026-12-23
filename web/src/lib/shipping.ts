import type { Address, AddressInput } from '../api/types';

// Carriers to suggest in the carrier box (any other name can be typed).
export const CARRIERS = ['Royal Mail', 'Parcelforce', 'DPD', 'DHL', 'UPS', 'FedEx', 'Evri', 'Yodel'];

// The country a new address starts with.
export const DEFAULT_COUNTRY = 'United Kingdom';

// An address as it's written on a parcel, a line each: who it's for (the customer, unless it names
// someone), the street lines, the town and postcode, the country.
export const addressLines = (a: Address, customer: string) =>
  [a.name ?? customer, a.line1, a.line2, `${a.city} ${a.postcode}`, a.country].filter((line): line is string => !!line);

// An address on one line, for a sentence: "12 High Street, Leeds LS1 4AB, United Kingdom".
export const addressOnOneLine = (a: Address) =>
  [a.line1, a.line2, `${a.city} ${a.postcode}`, a.country].filter(Boolean).join(', ');

// An address in its form's boxes: blank boxes for a new one.
export const addressInput = (a: Address | null): AddressInput => ({
  name: a?.name ?? '',
  line1: a?.line1 ?? '',
  line2: a?.line2 ?? '',
  city: a?.city ?? '',
  postcode: a?.postcode ?? '',
  country: a?.country ?? DEFAULT_COUNTRY,
});
