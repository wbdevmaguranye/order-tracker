import { Link } from 'react-router';
import type { useBackTo } from '../hooks/useBackTo';
import { formatDate } from '../lib/format';
import { orderPath } from '../lib/paths';
import { Copyable } from './DataTable';

// Table cells for an order's details, shared by the order list and the item list.

type BackState = ReturnType<typeof useBackTo>;

// A real link too: one click on the number opens the order, and keyboard users and "open in new tab"
// work. The click also reaches the row, which selects it. `back`: where the order page's back link goes.
export function OrderNumber({ id, back }: { id: number; back: BackState }) {
  return (
    <Copyable value={String(id)} label="order number">
      <Link to={orderPath(id)} state={back} className="text-blue-700 hover:underline dark:text-blue-400">
        {id}
      </Link>
    </Copyable>
  );
}

// The page's text can't be selected (see ListPage), except customers' names.
export function CustomerName({ name }: { name: string }) {
  return (
    <Copyable value={name} label="customer">
      <span className="select-text">{name}</span>
    </Copyable>
  );
}

export function PlacedDate({ at }: { at: string }) {
  return (
    <Copyable value={formatDate(at)} label="date placed">
      {formatDate(at)}
    </Copyable>
  );
}

// The colour of a quieter column, such as the date.
export const quiet = 'text-gray-600 dark:text-gray-400';
