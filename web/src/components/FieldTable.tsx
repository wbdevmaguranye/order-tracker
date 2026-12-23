import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

const muted = 'text-gray-500 dark:text-gray-400';
const line = 'border-gray-200 dark:border-gray-800';

// Fields as a table, one row each: the field's name in a shaded column on the left, its value on the
// right, with lines between the rows and the columns so each field reads on its own. Every field table
// has the same name column, so tables side by side line up.
// The line under the last row is a shadow, not a border: it takes no room, so a table that reaches the
// card's edge, or the next section's top line, shows one line there rather than two.
export function FieldTable({ children }: { children: ReactNode }) {
  return (
    <table
      className="w-full table-fixed text-sm shadow-[0_1px_0_var(--color-gray-200)] dark:shadow-[0_1px_0_var(--color-gray-800)]"
    >
      <colgroup>
        <col className="w-36" />
        <col />
      </colgroup>
      <tbody className="divide-y divide-gray-200 dark:divide-gray-800">{children}</tbody>
    </table>
  );
}

interface FieldProps {
  label: string;
  sub?: string;          // under the value, smaller: "2 days ago"
  actions?: ReactNode;   // at the value's right: Change, a copy button
  children: ReactNode;   // the value
}

export function Field({ label, sub, actions, children }: FieldProps) {
  return (
    <tr>
      <th
        scope="row"
        className={cn('border-r bg-gray-50 px-4 py-2.5 text-left align-top font-normal dark:bg-gray-800/40', line, muted)}
      >
        {label}
      </th>
      <td className="px-4 py-2.5 align-top">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 font-medium text-gray-900 dark:text-gray-100">
            {children}
            {sub && <span className={cn('block text-xs font-normal', muted)}>{sub}</span>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
        </div>
      </td>
    </tr>
  );
}

// A row across both columns, in place of fields: a form to change them.
export function FieldSpan({ children }: { children: ReactNode }) {
  return (
    <tr>
      <td colSpan={2} className="px-4 py-3">
        {children}
      </td>
    </tr>
  );
}

// A value that isn't there: "Not given", "None yet."
export function Missing({ children }: { children: ReactNode }) {
  return <span className={cn('font-normal', muted)}>{children}</span>;
}

// A titled group of fields, such as Customer: its name (and any link) on a bar, then its field table.
export function FieldSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <div className={cn('flex h-11 items-center justify-between gap-4 border-b px-4', line)}>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
