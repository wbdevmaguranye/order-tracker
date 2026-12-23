import type { ReactNode } from 'react';
import type { OrderDetail, OrderEdit } from '../api/types';
import { tableHead } from '../lib/cards';
import { cn } from '../lib/cn';
import { formatAgo, formatDateTime, timeOf } from '../lib/format';
import { OrderStatusBadge } from './OrderStatusBadge';

const muted = 'text-gray-500 dark:text-gray-400';
const cell = 'px-4 py-2.5';

interface Entry {
  key: string;
  at: string;
  rank: number;       // among entries at the same moment, the order they were made in
  change: string;
  from?: ReactNode;
  to?: ReactNode;
  note?: string;
}

const fieldName: Record<OrderEdit['field'], string> = { ShippingAddress: 'Address', Tracking: 'Tracking', Lines: 'Line' };

// Everything recorded about the order, newest first: when it was placed, each status change with its
// note, each change to its address and tracking with what it was before and after, and each line added,
// changed or removed.
export function OrderLog({ order }: { order: OrderDetail }) {
  const all = entries(order);
  const hasNotes = all.some(e => e.note);

  return (
    <table className="min-w-full text-sm">
      <thead className={tableHead}>
        <tr>
          <th className={cn(cell, 'py-2 font-medium')}>When</th>
          <th className={cn(cell, 'py-2 font-medium')}>Change</th>
          <th className={cn(cell, 'py-2 font-medium')}>Before</th>
          <th className={cn(cell, 'py-2 font-medium')}>After</th>
          {hasNotes && <th className={cn(cell, 'py-2 font-medium')}>Note</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
        {all.map(entry => (
          <tr key={entry.key} className="align-top">
            <td className={cn(cell, 'whitespace-nowrap')}>
              {formatDateTime(entry.at)}
              <span className={cn('block text-xs', muted)}>{formatAgo(entry.at)}</span>
            </td>
            <td className={cn(cell, 'font-medium whitespace-nowrap')}>{entry.change}</td>
            <td className={cn(cell, 'max-w-sm')}>{entry.from}</td>
            <td className={cn(cell, 'max-w-sm')}>{entry.to}</td>
            {hasNotes && <td className={cn(cell, 'max-w-sm text-gray-600 dark:text-gray-400')}>{entry.note}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const none = <span className={muted}>None</span>;

function entries(order: OrderDetail): Entry[] {
  const all: Entry[] = [
    { key: 'placed', at: order.placedAt, rank: 0, change: 'Order placed', to: <OrderStatusBadge status="New" /> },
    ...order.history.map(c => ({
      key: `status-${c.id}`,
      at: c.changedAt,
      rank: 1,
      change: 'Status changed',
      from: <OrderStatusBadge status={c.from} />,
      to: <OrderStatusBadge status={c.to} />,
      note: c.note ?? undefined,
    })),
    ...order.edits.map(e => ({
      key: `edit-${e.id}`,
      at: e.changedAt,
      rank: 2,
      change: `${fieldName[e.field]} ${e.from === null ? 'added' : e.to === null ? 'removed' : 'changed'}`,
      from: e.from ?? none,
      to: e.to ?? none,
    })),
  ];
  // Newest first, also among changes made together: the tracking given with "Mark as shipped" above the
  // status change, the address given with a new order above "Order placed".
  return all.sort((a, b) => timeOf(b.at) - timeOf(a.at) || b.rank - a.rank);
}
