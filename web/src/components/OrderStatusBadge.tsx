import type { OrderStatus } from '../api/types';
import { statusIcon } from '../lib/statusActions';
import { Badge, type BadgeVariant } from './Badge';

const variantFor: Record<OrderStatus, BadgeVariant> = {
  New: 'info',
  Picking: 'warning',
  Shipped: 'info',
  Delivered: 'success',
  Cancelled: 'danger',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={variantFor[status]}>{status}</Badge>;
}

// The order page's status, at the right of its title: the badge's colours, larger, with the status's
// icon, so it's seen at a glance.
export function OrderStatusChip({ status }: { status: OrderStatus }) {
  const Icon = statusIcon[status];
  return (
    <Badge
      variant={variantFor[status]}
      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm ring-1 ring-black/5 ring-inset dark:ring-white/10"
    >
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">Status: </span>
      {status}
    </Badge>
  );
}
