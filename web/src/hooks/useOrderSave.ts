import { useState } from 'react';
import { ApiError } from '../api/http';
import type { OrderDetail } from '../api/types';

// Saves a change to an order (its address, a line) with `request`, for a form. Saved: onSaved, with the
// order as the API has it now. Refused because the order changed meanwhile (409: someone shipped it, say;
// 404: the line, or the order, has gone): onStale, with why, so the form can close and the order be
// fetched again. Any other failure stays in `error`, for the form to show and the user to correct.
export function useOrderSave(onSaved: (order: OrderDetail) => void, onStale: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(request: () => Promise<OrderDetail>) {
    setBusy(true);
    setError(null);
    try {
      onSaved(await request());
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) onStale(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, save };
}
