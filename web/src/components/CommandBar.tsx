import type { ReactNode } from 'react';
import { useCopy } from '../hooks/useCopy';
import { cn } from '../lib/cn';
import { CheckIcon, LinkIcon, RefreshIcon } from './icons';

// A command on the bar: an icon and a word, with no box until the pointer is on it. `group`, so its icon
// greys out with it (group-disabled).
export const commandButton =
  'group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-gray-700 enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:cursor-not-allowed disabled:text-gray-400 dark:text-gray-200 dark:enabled:hover:bg-gray-800 dark:enabled:hover:text-white dark:disabled:text-gray-600';

// A command's icon, grey unless the command gives it a colour.
export const commandIcon = 'size-4 shrink-0 text-gray-500 group-disabled:text-current dark:text-gray-400';

// The words of a tool (Refresh, Export CSV, Copy link): shown when the bar is 72rem wide or more (a screen
// about 1,400px wide). Narrower, the tool is just its icon, named by aria-label and with a tooltip.
export const toolLabel = 'hidden @6xl:inline';

// A thin upright line between groups of commands, level with their middle (the bar lines things up at the top).
export function CommandDivider() {
  return <span aria-hidden className="mx-1.5 my-1.5 h-5 w-px shrink-0 bg-gray-200 dark:bg-gray-700" />;
}

interface CommandBarProps {
  children?: ReactNode;     // the page's own commands, after Refresh
  tools?: ReactNode;        // the page's own tools, before Copy link, such as Export CSV
  onRefresh?: () => void;   // none on a page with nothing to load again, such as a new order's
  refreshing?: boolean;     // the page is loading: the refresh icon turns
  className?: string;
}

// The bar across the top of a page: on the left, commands that act on the page's rows; on the far right,
// tools for the page itself, such as exporting the list or copying a link to it. Sharing and permissions
// join them there once people sign in.
export function CommandBar({ children, tools, onRefresh, refreshing, className }: CommandBarProps) {
  return (
    <div
      className={cn(
        // px-3.5: a command's own padding (px-2.5) takes the first icon to the page's 24px margin.
        // -mx-6 -mt-6: out to the edges of the content area, over <main>'s padding (p-6).
        // shrink-0: the page is a column as tall as the screen, which would squash the bar to fit.
        // sticky: on a page that scrolls (an order's), it stays at the top. -top-6: sticking is measured
        // inside <main>'s padding, so this takes it up to the very top.
        // Lined up at the top: when the commands need a second line, the tools stay on the first.
        // @container: on a narrow bar the tools drop their words (toolLabel), leaving the room to the commands.
        '@container sticky -top-6 z-20 -mx-6 -mt-6 flex shrink-0 items-start border-b border-gray-200 bg-white px-3.5 py-2 dark:border-gray-800 dark:bg-gray-900',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-0.5 gap-y-1">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh"
            title="Load this page again, with any changes since"
            className={commandButton}
          >
            <RefreshIcon className={cn(commandIcon, refreshing && 'animate-spin motion-reduce:animate-none')} />
            <span className={toolLabel}>Refresh</span>
          </button>
        )}
        {onRefresh && children && <CommandDivider />}
        {children}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 pl-4">
        {tools}
        <CopyLinkCommand />
      </div>
    </div>
  );
}

// Copies the page's address, with its filters and page number, to send to someone or keep.
function CopyLinkCommand() {
  const { state, copy } = useCopy();
  const message = state === 'copied' ? 'Link copied' : state === 'failed' ? 'Couldn’t copy' : 'Copy link';
  return (
    <>
      <button
        type="button"
        onClick={() => void copy(window.location.href)}
        aria-label={message}
        title="Copy a link to this page, filters included"
        className={commandButton}
      >
        {state === 'copied' ? (
          <CheckIcon className={cn(commandIcon, 'text-green-600 dark:text-green-400')} />
        ) : (
          <LinkIcon className={commandIcon} />
        )}
        <span className={toolLabel}>{message}</span>
      </button>
      {/* Said by screen readers, whether or not the words show. */}
      <span aria-live="polite" className="sr-only">
        {state === 'idle' ? '' : message}
      </span>
    </>
  );
}
