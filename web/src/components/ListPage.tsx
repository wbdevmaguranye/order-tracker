import type { ReactNode } from 'react';

interface ListPageProps {
  title: string;
  count: string | undefined; // how many match, e.g. "3,984 orders"; undefined until loaded
  filters: ReactNode;
  children: ReactNode;       // the table, or an error panel
  footer: ReactNode;         // the totals and pagination
}

// The layout of a list page (orders, items). It fills the content area: the header and footer keep their
// size; the table is as tall as its rows, and scrolls when they don't fit. The footer is always at the
// bottom of the screen (mt-auto takes up any spare height above it), so the totals and pagination stay in
// one place however few rows a filter leaves.
// The page's text can't be selected, so a drag or double click doesn't highlight it; the tables opt
// customers' names back in.
export function ListPage({ title, count, filters, children, footer }: ListPageProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 select-none">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{count ?? '\u00a0'}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{filters}</div>
      </header>

      {children}

      <div className="mt-auto flex flex-col gap-4">{footer}</div>
    </div>
  );
}
