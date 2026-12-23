// How many of a product a line can have: the API's AddLineRequest.MaxQuantity.
export const MAX_QUANTITY = 10_000;

// The most lines a new order can have: the API's PlaceOrderRequest.MaxLines.
export const MAX_NEW_ORDER_LINES = 100;

export const badQuantity = `The quantity must be a whole number from 1 to ${MAX_QUANTITY.toLocaleString('en-GB')}.`;

// A quantity as typed: a whole number from 1 to MAX_QUANTITY, or null.
export function readQuantity(text: string) {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY ? n : null;
}
