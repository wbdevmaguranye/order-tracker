import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useCopy } from '../hooks/useCopy';
import { cn } from '../lib/cn';
import { CheckIcon, LinkIcon, RefreshIcon } from './icons';

// A command on the bar: an icon and a word, with no box until the pointer is on it. `group`, so its icon
// greys out with it (group-disabled).
export const commandButton =
  'group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-gray-700 enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:cursor-not-allowed disabled:text-gray-400 dark:text-gray-200 dark:enabled:hover:bg-gray-800 dark:enabled:hover:text-white dark:disabled:text-gray-600';

// A command's icon, grey unless the command gives it a colour.
export const commandIcon = 'size-4 shrink-0 text-gray-500 group-disabled:text-current dark:text-gray-400';

// A tool (Export CSV, Copy link): commandButton, but just its icon (a square box under the pointer), named
// by aria-label and with a tooltip saying what it does.
export const toolButton =
  'group inline-flex size-8 shrink-0 items-center justify-center rounded-md text-gray-700 enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:cursor-not-allowed disabled:text-gray-400 dark:text-gray-200 dark:enabled:hover:bg-gray-800 dark:enabled:hover:text-white dark:disabled:text-gray-600';

// The word of Refresh: shown when the bar is 72rem wide or more (a screen about 1,400px wide). Narrower,
// it's just its icon, named by aria-label and with a tooltip.
const refreshLabel = 'hidden @6xl:inline';

// A command in the selection bar: commandButton, but with an orange box under the pointer, to suit the
// bar's shading.
export const selectionButton =
  'group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-gray-700 enabled:hover:bg-orange-100 enabled:hover:text-gray-900 disabled:cursor-not-allowed disabled:text-gray-400 dark:text-gray-200 dark:enabled:hover:bg-orange-500/20 dark:enabled:hover:text-white dark:disabled:text-gray-600';

// A divider in the selection bar.
export const selectionDivider = 'bg-orange-200 dark:bg-orange-500/30';

// A thin upright line between groups of commands, level with their middle (the bar lines things up at the top).
export function CommandDivider({ className }: { className?: string }) {
  return (
    <span aria-hidden data-divider className={cn('mx-1.5 my-1.5 h-5 w-px shrink-0 bg-gray-200 dark:bg-gray-700', className)} />
  );
}

interface CommandBarProps {
  children?: ReactNode;     // the page's own commands, after Refresh
  tools?: ReactNode;        // the page's own tools, before Copy link, such as Export CSV
  selection?: ReactNode;    // rows are ticked: the selection bar, after the commands and tools
  heading?: ReactNode;      // a line above the commands, such as a list's breadcrumb
  onRefresh?: () => void;   // none on a page with nothing to load again, such as a new order's
  refreshing?: boolean;     // the page is loading: the refresh icon turns
  inline?: boolean;         // the tools straight after the commands (a list page's), not on the far right
  className?: string;
}

// The white strip across the top of a page, which stays there as the page scrolls: the commands, and the
// tools (icons for the page itself, such as exporting the list or copying a link to it). On an order's
// page the tools are on the far right. A list page has its breadcrumb above the commands, with a line
// between them, and its tools straight after the commands (inline).
// With rows ticked, the selection bar comes after them, shaded orange like the open row: what's ticked,
// and what can be done with it. The commands and tools stay as they are.
export function CommandBar({
  children,
  tools,
  selection,
  heading,
  onRefresh,
  refreshing,
  inline = false,
  className,
}: CommandBarProps) {
  const commandsRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<HTMLDivElement>(null);

  // Clearing the selection (or making a change, which clears it) takes away the button that had the
  // focus: give it to the first command, so the keyboard carries on from the bar, not from the top of the
  // page.
  const selecting = Boolean(selection);
  const wasSelecting = useRef(selecting);
  useLayoutEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (wasSelecting.current && !selecting && lost)
      commandsRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
    wasSelecting.current = selecting;
  }, [selecting]);

  // When the selection bar is too narrow for one line, what comes after a divider starts the next line:
  // the divider, left at the end of the line above with nothing after it, is hidden. (Hidden, not taken
  // out, so the line doesn't then fit and bring it back.)
  useLayoutEffect(() => {
    const box = selectionRef.current;
    if (!box) return;
    const place = () => {
      for (const d of box.querySelectorAll<HTMLElement>('[data-divider]')) {
        const next = d.nextElementSibling as HTMLElement | null;
        d.style.visibility = next && next.offsetTop >= d.offsetTop + d.offsetHeight ? 'hidden' : '';
      }
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [selecting]);

  const commands = (
    <>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh"
          title="Load this page again, with any changes since"
          className={commandButton}
        >
          <RefreshIcon className={cn(commandIcon, refreshing && 'animate-spin motion-reduce:animate-none')} />
          <span className={refreshLabel}>Refresh</span>
        </button>
      )}
      {onRefresh && children && <CommandDivider />}
      {children}
    </>
  );

  const toolList = (
    <>
      {tools}
      <CopyLinkCommand />
    </>
  );

  // No padding of its own: as tall as a command, so the bar keeps its height. min-w-0: on a bar too narrow
  // for it, it's the part that gives way, its commands going onto a second line inside it.
  const selectionBox = selection && (
    <div
      ref={selectionRef}
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-0.5 rounded-lg bg-orange-50 px-1 ring-1 ring-orange-200 ring-inset dark:bg-orange-500/10 dark:ring-orange-500/30',
        inline && 'ml-2',
      )}
    >
      {selection}
    </div>
  );

  return (
    <div
      className={cn(
        // -mx-6 -mt-6: out to the edges of the content area, over <main>'s padding (p-6).
        // shrink-0: the page is a column as tall as the screen, which would squash the strip to fit.
        // sticky: on a page that scrolls (an order's), the strip stays at the top. -top-6: sticking is
        // measured inside <main>'s padding, so this takes it up to the very top.
        'sticky -top-6 z-20 -mx-6 -mt-6 shrink-0 border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900',
        className,
      )}
    >
      {/* As tall as the sidebar's name (h-12), so it's level with it; px-6: the page's margin. */}
      {heading && (
        <div className="flex h-12 items-center border-b border-gray-200 px-6 dark:border-gray-800">{heading}</div>
      )}

      {/* px-3.5: a command's own padding (px-2.5) takes the first icon to the page's 24px margin. py-2: as
          tall as the sidebar's name, so with no heading the commands are level with it. Lined up at the
          top: when the selection needs a second line, the rest stays on the first. @container: on a
          narrow strip Refresh drops its word. */}
      <div className="@container flex items-start px-3.5 py-2">
        {inline ? (
          <>
            {/* Always shown in full, ticked rows or not. */}
            <div ref={commandsRef} className="flex shrink-0 items-start gap-0.5">
              {commands}
              {(onRefresh || children) && <CommandDivider />}
              {toolList}
            </div>
            {selectionBox}
          </>
        ) : (
          <>
            {/* Takes the spare width, which puts the tools on the far right. */}
            <div ref={commandsRef} className="flex min-w-0 flex-1 flex-wrap items-start gap-0.5 gap-y-1">
              {commands}
              {selectionBox}
            </div>
            <div className="flex shrink-0 items-center gap-0.5 pl-4">{toolList}</div>
          </>
        )}
      </div>
    </div>
  );
}

// Copies the page's address, with its filters and page number, to send to someone or keep. Its icon turns
// to a green tick when it's copied.
function CopyLinkCommand() {
  const { state, copy } = useCopy();
  const message = state === 'copied' ? 'Link copied' : state === 'failed' ? 'Couldn’t copy the link' : 'Copy link';
  return (
    <>
      <button
        type="button"
        onClick={() => void copy(window.location.href)}
        aria-label={message}
        title={state === 'idle' ? 'Copy a link to this page, filters included' : message}
        className={toolButton}
      >
        {state === 'copied' ? (
          <CheckIcon className={cn(commandIcon, 'text-green-600 dark:text-green-400')} />
        ) : (
          <LinkIcon className={commandIcon} />
        )}
      </button>
      {/* Said by screen readers. */}
      <span aria-live="polite" className="sr-only">
        {state === 'idle' ? '' : message}
      </span>
    </>
  );
}
