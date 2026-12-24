import { Link } from 'react-router';
import { ChevronRightIcon } from './icons';

// A step in the breadcrumb: a section or page above this one (with its link, when it's a page of its
// own); the last step is the page itself.
export interface Crumb {
  label: string;
  to?: string;
}

// A step above the page: grey, a link when it's a page of its own, then a chevron.
function StepAbove({ label, to }: Crumb) {
  return (
    <li className="flex items-center gap-1">
      {to ? (
        <Link to={to} className="text-gray-500 hover:text-blue-600 hover:underline dark:text-gray-400 dark:hover:text-blue-400">
          {label}
        </Link>
      ) : (
        <span className="text-gray-500 dark:text-gray-400">{label}</span>
      )}
      <ChevronRightIcon className="size-4 text-gray-400 dark:text-gray-500" />
    </li>
  );
}

// Where a page is, at the top of its strip: Orders › List, Orders › Order 11011. The last step is the page.
export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  const page = crumbs.at(-1);
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-lg">
        {crumbs.slice(0, -1).map(c => (
          <StepAbove key={c.label} {...c} />
        ))}
        {page && (
          <li aria-current="page" className="font-semibold">
            {page.label}
          </li>
        )}
      </ol>
    </nav>
  );
}
