import type { Address, AddressInput } from '../api/types';

// Each carrier's own tracking page for a parcel. Carriers change these now and then: these were their
// published formats in October 2026. (Yodel's sends on to InPost, who deliver for them now.)
const TRACKING_PAGES: Record<string, (n: string) => string> = {
  'Royal Mail': n => `https://www.royalmail.com/track-your-item#/tracking-results/${n}`,
  Parcelforce: n => `https://www.parcelforce.com/track-trace?trackNumber=${n}`,
  DPD: n => `https://track.dpd.co.uk/parcels/${n}`,
  DHL: n => `https://www.dhl.com/gb-en/home/tracking.html?tracking-id=${n}&submit=1`,
  UPS: n => `https://www.ups.com/track?tracknum=${n}`,
  FedEx: n => `https://www.fedex.com/fedextrack/?trknbr=${n}`,
  Evri: n => `https://www.evri.com/track/parcel/${n}/details`,
  Yodel: n => `https://www.yodel.co.uk/tracking/${n}`,
};

// Carriers to suggest in the carrier box (any other name can be typed).
export const CARRIERS = Object.keys(TRACKING_PAGES);

// The carrier's page for following the parcel, or null for a carrier we don't know (any name can be
// typed). The carrier's name is matched without regard to case or spaces: "royal mail", "RoyalMail".
export function trackingPage(carrier: string | null, trackingNumber: string | null): string | null {
  if (!carrier || !trackingNumber) return null;
  const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  const name = CARRIERS.find(c => squash(c) === squash(carrier));
  return name ? TRACKING_PAGES[name](encodeURIComponent(trackingNumber)) : null;
}

// The country a new address starts with.
export const DEFAULT_COUNTRY = 'United Kingdom';

// A whole UK postcode as it's written, however it was typed ("ls14ap" → "LS1 4AP"); null if it isn't one.
// The same check as the API's UkPostcode.
export function ukPostcode(text: string): string | null {
  const squashed = text.replace(/\s+/g, '').toUpperCase();
  return /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/.test(squashed) ? `${squashed.slice(0, -3)} ${squashed.slice(-3)}` : null;
}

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
