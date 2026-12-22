export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-gray-500 dark:text-gray-400">Coming soon.</p>
    </div>
  );
}
