import { useLocation } from 'react-router';

// The order page's back link returns to the list the order was opened from, with its filters and page.
// The list puts that in the state of its links to an order (useBackTo), and the order page reads it
// (readBackTo). Opened any other way (a typed or shared link), the back link goes to all orders.
interface BackTo {
  path: string;  // the list's path and query string
  label: string; // the list's name, for the link: "← Items"
}

export function useBackTo(label: string): { backTo: BackTo } {
  const { pathname, search } = useLocation();
  return { backTo: { path: pathname + search, label } };
}

// History state can hold anything, so check its shape before using it.
export function readBackTo(state: unknown): BackTo | undefined {
  const backTo: unknown = (state as { backTo?: unknown } | null)?.backTo;
  if (typeof backTo !== 'object' || backTo === null) return undefined;
  const { path, label } = backTo as Record<string, unknown>;
  return typeof path === 'string' && path.startsWith('/') && typeof label === 'string' ? { path, label } : undefined;
}
