import { NavLink, Outlet } from 'react-router';
import { cn } from '../lib/cn';
import { ThemeToggle } from './ThemeToggle';

const navItems = [
  { to: '/orders', label: 'Orders' },
  { to: '/customers', label: 'Customers' },
  { to: '/products', label: 'Products' },
];

export function AppLayout() {
  return (
    // Exactly one screen tall: the sidebar never moves, and scrolling happens inside <main> or deeper.
    <div className="flex h-dvh overflow-hidden bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      {/* The sidebar is controls, not content: its text can't be selected. */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-gray-200 bg-white select-none dark:border-gray-800 dark:bg-gray-900">
        <div className="px-5 py-5 text-lg font-semibold tracking-tight">Order Tracker</div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'block rounded-md px-3 py-2 text-sm font-medium',
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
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
