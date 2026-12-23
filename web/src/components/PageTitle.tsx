import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRightIcon } from './icons';

// A step in the breadcrumb: a section or page above this one (with its link, when it's a page of its
// own); the last step is the page itself.
export interface Crumb {
  label: string;
  to?: string;
}

interface PageTitleProps {
  crumbs: Crumb[];        // e.g. Orders › List › Order 9286: the last is the page's title
  aside?: ReactNode;      // at the right end of the row, such as an order's status
}

// Where the page sits, as a breadcrumb under the command bar: the steps above it, then its title.
export function PageTitle({ crumbs, aside }: PageTitleProps) {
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
      {aside && <div className="ml-auto flex items-center gap-2 pl-4 text-base">{aside}</div>}
    </div>
  );
}
