import { formatDateTime } from '../lib/format';

export interface TimelineEvent {
  id: string | number;
  title: string;
  at: string;       // ISO date string from the API
  detail?: string;
}

export function OrderTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="space-y-5 border-l border-gray-200 pl-5 dark:border-gray-700">
      {events.map(event => (
        <li key={event.id} className="relative">
          <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white dark:ring-gray-900" />
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{event.title}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{formatDateTime(event.at)}</p>
          {event.detail && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{event.detail}</p>}
        </li>
      ))}
    </ol>
  );
}
