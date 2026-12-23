import { cn } from '../lib/cn';
import { formatDateTime } from '../lib/format';

export interface TimelineEvent {
  id: string | number;
  title: string;
  at?: string;        // ISO date string from the API; left out when the time isn't known
  detail?: string;
  muted?: boolean;    // something we know happened but have no record of: a hollow grey dot
}

export function OrderTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="space-y-5 border-l border-gray-200 pl-5 dark:border-gray-700">
      {events.map(event => (
        <li key={event.id} className="relative">
          <span
            className={cn(
              'absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-gray-900',
              event.muted ? 'border-2 border-gray-400 bg-white dark:border-gray-500 dark:bg-gray-900' : 'bg-blue-600',
            )}
          />
          <p
            className={cn(
              'text-sm font-medium',
              event.muted ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100',
            )}
          >
            {event.title}
          </p>
          {event.at && <p className="text-xs text-gray-500 dark:text-gray-400">{formatDateTime(event.at)}</p>}
          {event.detail && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{event.detail}</p>}
        </li>
      ))}
    </ol>
  );
}
