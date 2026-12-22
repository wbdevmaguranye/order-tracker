import type { OrderSummary } from '../api/types';
import { OrderCard } from './OrderCard';

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  if (orders.length === 0) return <p className="text-gray-500">No orders match.</p>;

  return (
    <div className="grid gap-3">
      {orders.map(order => (
        <OrderCard key={order.id} order={order} />
      ))}
    </div>
  );
}