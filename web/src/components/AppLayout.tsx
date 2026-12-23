import { useId, useState } from 'react';
import { Link, matchPath, NavLink, Outlet, useLocation } from 'react-router';
import { cn } from '../lib/cn';
import { ITEMS_PATH } from '../lib/paths';
import { ChevronDownIcon } from './icons';
import { ThemeToggle } from './ThemeToggle';

interface NavItem {
  to: string;
  label: string;
  children?: { to: string; label: string }[]; // pages under this one: the item opens and closes
}

const navItems: NavItem[] = [
  { to: '/orders', label: 'Orders', children: [{ to: ITEMS_PATH, label: 'Items' }] },
  { to: '/customers', label: 'Customers' },
  { to: '/products', label: 'Products' },
];

const linkClass = (active: boolean) =>
  cn(
    'block rounded-md px-3 py-2 text-sm font-medium',
    active
      ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100',
  );

// A menu item with pages under it: its own link, a button to show or hide the pages under it (shown at
// first), and those pages, indented. The item is highlighted on its own pages (the order list and an
// order's details), and on a page under it while those are hidden, so the highlight never disappears.
function NavGroup({ to, label, children = [] }: NavItem) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(true);
  const listId = useId();

  const onChild = children.some(c => matchPath({ path: c.to, end: false }, pathname));
  const active = Boolean(matchPath({ path: to, end: false }, pathname)) && (!onChild || !open);

  return (
    <div>
      <div className="relative">
        <Link to={to} aria-current={active ? 'page' : undefined} className={cn(linkClass(active), 'pr-10')}>
          {label}
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`${open ? 'Hide' : 'Show'} ${label} pages`}
          onClick={() => setOpen(o => !o)}
          className="absolute inset-y-0 right-1 my-auto size-7 rounded-md text-gray-400 hover:bg-black/5 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-gray-200"
        >
          <ChevronDownIcon className={cn('mx-auto size-4 transition-transform', !open && '-rotate-90')} />
        </button>
      </div>

      {open && (
        <div id={listId} className="mt-1 ml-4 space-y-1 border-l border-gray-200 pl-2 dark:border-gray-800">
          {children.map(c => (
            <NavLink key={c.to} to={c.to} className={({ isActive }) => linkClass(isActive)}>
              {c.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  return (
    // Exactly one screen tall: the sidebar never moves, and scrolling happens inside <main> or deeper.
    <div className="flex h-dvh overflow-hidden bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      {/* The sidebar is controls, not content: its text can't be selected. */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-gray-200 bg-white select-none dark:border-gray-800 dark:bg-gray-900">
        {/* As tall as a page's command bar, so the name sits level with its commands. */}
        <div className="flex h-12 shrink-0 items-center px-5 text-lg font-semibold tracking-tight">Order Tracker</div>

        <nav className="flex-1 space-y-1 px-3 pt-4" aria-label="Main">
          {navItems.map(item =>
            item.children ? (
              <NavGroup key={item.to} {...item} />
            ) : (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => linkClass(isActive)}>
                {item.label}
              </NavLink>
            ),
          )}
        </nav>

        <div className="px-3 pb-3">
          <ThemeToggle />
        </div>

        {/* Sign-in goes here later */}
        <div className="border-t border-gray-200 px-5 py-4 text-sm dark:border-gray-800">
          <p className="font-medium">Not signed in</p>
          <p className="text-gray-500 dark:text-gray-400">Sign-in comes later</p>
        </div>
      </aside>

      {/* A page that should fill the height (Orders) uses flex-1 min-h-0 and scrolls its own parts;
          any other page that grows too tall scrolls here. */}
      <main className="scrollbar flex min-w-0 flex-1 flex-col overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
