import { useLocation } from 'react-router';
import type { Crumb } from '../components/Breadcrumb';

// An order's breadcrumb (and Back, once a new one is placed) returns to the list it was opened from, with
// its filters and page. The list puts that in the state of its links to an order (useBackTo), and the
// order page reads it (readBackTo). Opened any other way (a typed or shared link), it goes to all orders.
interface BackTo {
  path: string;  // the list's path and query string
  label: string; // the list's name, for the breadcrumb: Orders, Items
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

// The steps above an order (or a new one) in its breadcrumb. Orders links back to the order list it was
// opened from, with its filters and page; from a list under Orders (Items), that list comes next:
// Orders › Order 11011, Orders › Items › Order 11011.
export function crumbsAbove(back: BackTo | undefined): Crumb[] {
  if (!back || back.label === 'Orders') return [{ label: 'Orders', to: back?.path ?? '/orders' }];
  return [
    { label: 'Orders', to: '/orders' },
    { label: back.label, to: back.path },
  ];
}
