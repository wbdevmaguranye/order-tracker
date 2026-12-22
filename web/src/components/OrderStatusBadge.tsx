import type { OrderStatus } from '../api/types';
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