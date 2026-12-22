import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link to="/orders" className="mt-2 inline-block text-blue-700 hover:underline dark:text-white">
        Go to orders
      </Link>
    </div>
  );
}
