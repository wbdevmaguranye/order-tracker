import type { ReactElement, SVGProps } from 'react';
import type { OrderStatus } from '../api/types';
import { BanIcon, CircleCheckIcon, InboxIcon, PickListIcon, TruckIcon, UndoIcon } from '../components/icons';
import { cn } from './cn';

// What a status change is called on its button (one order; the list's bulk bar says "Cancel orders").
export const actionLabel: Record<OrderStatus, string> = {
  New: 'Move back to New',
  Picking: 'Start picking',
  Shipped: 'Mark as shipped',
  Delivered: 'Mark as delivered',
  Cancelled: 'Cancel order',
};

// The changes always on a command bar, greyed out until they can be made, so they're found in the same
// place every time. Moving back to New isn't one: the rules don't allow it today, so it shows only when an
// order can make it.
export const barStatuses: OrderStatus[] = ['Picking', 'Shipped', 'Delivered', 'Cancelled'];

// What an order that can't make a change can't do: "None of the selected orders can be cancelled".
export const cantPhrase: Record<OrderStatus, string> = {
  New: 'move back to New',
  Picking: 'start picking',
  Shipped: 'be marked as shipped',
  Delivered: 'be marked as delivered',
  Cancelled: 'be cancelled',
};

// Delivered and Cancelled are final (the API's OrderStatusRules): nothing can undo them.
export const isFinal = (status: OrderStatus) => status === 'Delivered' || status === 'Cancelled';

const button =
  'rounded-md border px-3 py-1.5 text-sm font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50';
const forward =
  'border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/60 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/20';
const danger =
  'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25';
const plain =
  'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800';

// A button for a change to `to`: the brand orange, red for cancelling.
export const statusButton = (to: OrderStatus) => cn(button, to === 'Cancelled' ? danger : forward);

// A button that saves, such as Save address: the brand orange.
export const saveButton = cn(button, forward);

// A button that changes nothing, such as Back.
export const plainButton = cn(button, plain);

// A button that takes something away, such as Remove line: red, as cancelling is.
export const dangerButton = cn(button, danger);

// The icon for a change to each status.
export const actionIcon: Record<OrderStatus, (props: SVGProps<SVGSVGElement>) => ReactElement> = {
  New: UndoIcon,
  Picking: PickListIcon,
  Shipped: TruckIcon,
  Delivered: CircleCheckIcon,
  Cancelled: BanIcon,
};

// The icon for each status itself, on the order page's status chip.
export const statusIcon: Record<OrderStatus, (props: SVGProps<SVGSVGElement>) => ReactElement> = {
  New: InboxIcon,
  Picking: PickListIcon,
  Shipped: TruckIcon,
  Delivered: CircleCheckIcon,
  Cancelled: BanIcon,
};
