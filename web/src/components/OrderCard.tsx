import type { OrderSummary } from '../api/types';
import { cn } from '../lib/cn';
import { formatDate, formatMoney } from '../lib/format';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrderCardProps {
  order: OrderSummary;
  compact?: boolean;
}

export function OrderCard({ order, compact = false }: OrderCardProps) {
  return (
    <article className={cn('rounded-lg border border-gray-200 bg-white', compact ? 'px-3 py-2' : 'px-4 py-3')}>
      <header className="flex items-center justify-between">
        <strong>#{order.id}</strong>
        <OrderStatusBadge status={order.status} />
      </header>
      <p>{order.customer}</p>
      <p className="mt-1 text-sm text-gray-500">
        {formatMoney(order.total)} · {formatDate(order.placedAt)}
        {!compact && <> · {order.lineCount} {order.lineCount === 1 ? 'line' : 'lines'}</>}
      </p>
    </article>
  );
}