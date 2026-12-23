import type { ReactNode } from 'react';
import { XIcon } from './icons';

interface SavedNoticeProps {
  children: ReactNode;      // what was saved: "Added Acme Ltd."
  onShow?: () => void;      // given when the list doesn't show it (its filters or page leave it out)
  onDismiss: () => void;
}

// Says what a form saved, under a list's command bar. When the list as it's filtered and paged doesn't
// show it, a button brings it into view.
export function SavedNotice({ children, onShow, onDismiss }: SavedNoticeProps) {
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300"
    >
      <p>
        <span className="font-medium">{children}</span>
        {onShow && (
          <>
            {' '}
            It isn’t on this page of the list.{' '}
            <button type="button" onClick={onShow} className="font-medium underline underline-offset-2 hover:no-underline">
              Show it
            </button>
          </>
        )}
      </p>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-0.5 opacity-70 hover:opacity-100">
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
