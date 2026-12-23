import { cn } from '../lib/cn';
import { CopyButton } from './CopyButton';

export interface Total {
  label: string;
  value: string | undefined; // undefined until loaded: shows "–"
}

interface TotalsBarProps {
  label: string;     // what the totals cover, e.g. "Totals for all orders"
  totals: Total[];
  busy?: boolean;    // new totals are loading: dim the old ones
}

// Totals over every row that matches the filters (all pages, not just this one), each with a copy
// button. A bar of its own, styled like the table's header row.
export function TotalsBar({ label, totals, busy = false }: TotalsBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-800">
      <p className="text-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">{label}</p>

      <dl className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 transition-opacity', busy && 'opacity-60')}>
        {totals.map(({ label, value }) => (
          <div key={label} className="flex items-center gap-1.5">
            <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
            <dd className="font-semibold text-gray-900 tabular-nums dark:text-gray-100">{value ?? '–'}</dd>
            {value && <CopyButton value={value} label={label.toLowerCase()} />}
          </div>
        ))}
      </dl>
    </div>
  );
}
