import { useState } from 'react';

interface DateRangeFilterProps {
  label: string;
  from?: string; // yyyy-MM-dd
  to?: string;   // yyyy-MM-dd
  onChange: (from: string | undefined, to: string | undefined) => void;
}

const inputClass =
  'h-7 rounded-md border border-gray-300 bg-white px-2 py-0 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100';

// Two date boxes, from and to, both days included. Each limits the other in its calendar, so the
// range can't be picked backwards.
export function DateRangeFilter({ label, from, to, onChange }: DateRangeFilterProps) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
      {label}
      <DateInput aria-label={`${label} from`} value={from} max={to} onCommit={next => onChange(next, to)} />
      <span aria-hidden>–</span>
      <DateInput aria-label={`${label} to`} value={to} min={from} onCommit={next => onChange(from, next)} />
    </div>
  );
}

interface DateInputProps {
  'aria-label': string;
  value?: string;
  min?: string;
  max?: string;
  onCommit: (value: string | undefined) => void;
}

// A date box that only passes on a whole date. While a year is being typed the box holds 0002, 0020,
// 0202 on the way to 2025: those stay in the box and are not searched for.
function DateInput({ value, onCommit, ...rest }: DateInputProps) {
  const [draft, setDraft] = useState(value ?? '');

  // When the date changes from outside (the back button, Clear filters), show it.
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(value ?? '');
  }

  return (
    <input
      type="date"
      value={draft}
      onChange={e => {
        const next = e.target.value;
        setDraft(next);
        if (next === '') onCommit(undefined);          // cleared
        else if (Number(next.slice(0, 4)) >= 1900) onCommit(next);
      }}
      className={inputClass}
      {...rest}
    />
  );
}
