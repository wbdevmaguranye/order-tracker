import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CommandBar } from './CommandBar';
import { ChevronRightIcon } from './icons';

// A step in the breadcrumb: a page above this one, with its link; the last step is the page itself.
export interface Crumb {
  label: string;
  to?: string;
}

interface ListPageProps {
  crumbs: Crumb[];           // e.g. Orders › Items: the last is the page's title
  commands?: ReactNode;      // the page's commands, on the command bar
  notice?: ReactNode;        // a message under the command bar, such as what a command did
  onRefresh: () => void;     // load the list and its totals again
  refreshing: boolean;
  filters: ReactNode;
  children: ReactNode;       // the table, or an error panel
  footer: ReactNode;         // the totals and pagination
}

// The layout of a list page (orders, items, customers, products). It fills the content area: from the top,
// the command bar (across the whole width), any notice, the breadcrumb, the filters, the table, then the
// totals and pagination (which say how many rows match). The table is as tall as its rows, and scrolls
// when they don't fit. The footer is always at the bottom of the screen (mt-auto takes up any spare height
// above it), so the totals and pagination stay in one place however few rows a filter leaves.
// The page's text can't be selected, so a drag or double click doesn't highlight it; the tables opt
// customers' names back in.
export function ListPage({
  crumbs,
  commands,
  notice,
  onRefresh,
  refreshing,
  filters,
  children,
  footer,
}: ListPageProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 select-none">
      {/* Out to the edges of the content area, over <main>'s padding. */}
      <CommandBar onRefresh={onRefresh} refreshing={refreshing} className="-mx-6 -mt-6 mb-1">
        {commands}
      </CommandBar>

      {notice}

      <header className="flex flex-col gap-2.5">
        <PageTitle crumbs={crumbs} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{filters}</div>
      </header>

      {children}

      <div className="mt-auto flex flex-col gap-4">{footer}</div>
    </div>
  );
}

// Where the page sits, e.g. Orders › List: the steps above it (links, when they're pages of their own),
// then its title.
function PageTitle({ crumbs }: { crumbs: Crumb[] }) {
  const above = crumbs.slice(0, -1);
  const title = crumbs.at(-1)?.label;
  return (
    <div className="flex flex-wrap items-center gap-x-1 text-lg">
      {above.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-1">
            {above.map(c => (
              <li key={c.label} className="flex items-center gap-1">
                {c.to ? (
                  <Link
                    to={c.to}
                    className="text-gray-500 hover:text-blue-600 hover:underline dark:text-gray-400 dark:hover:text-blue-400"
                  >
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-gray-500 dark:text-gray-400">{c.label}</span>
                )}
                <ChevronRightIcon className="size-4 text-gray-400 dark:text-gray-500" />
              </li>
            ))}
          </ol>
        </nav>
      )}
      <h1 className="font-semibold">{title}</h1>
    </div>
  );
}
