import { format } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { MAX_EXPORT_ROWS, saveFile } from '../lib/download';
import { formatCount, formatCountOf } from '../lib/format';
import { CommandBar, commandButton, commandIcon, toolLabel } from './CommandBar';
import { DownloadIcon, XIcon } from './icons';
import { PageTitle, type Crumb } from './PageTitle';

// A list's CSV file: what Export CSV downloads.
export interface ListExport {
  name: string;                          // the file's name before the date: orders → orders-2026-12-23.csv
  rows: number | undefined;              // how many rows the filters match (undefined: not loaded yet)
  noun: [one: string, many: string];     // what a row is, for the command's tooltip: ['order', 'orders']
  load: () => Promise<Blob>;             // the file, from the API: every row the filters match
}

interface ListPageProps {
  crumbs: Crumb[];           // e.g. Orders › Items: the last is the page's title
  commands?: ReactNode;      // the page's commands, on the command bar
  csv?: ListExport;          // an Export CSV tool, on the right of the bar with Copy link
  notice?: ReactNode;        // a message under the command bar, such as what a command did
  onRefresh: () => void;     // load the list and its totals again
  refreshing: boolean;
  filters: ReactNode;
  children: ReactNode;       // the table, or an error panel
  footer: ReactNode;         // the totals and pagination
}

// The layout of a list page (orders, items, customers, products). It fills the content area: from the top,
// the command bar (across the whole width), any notice, the breadcrumb, the filters, the table, then the
// totals and pagination (which say how many rows match). The table is as tall as its rows, and scrolls
// when they don't fit. The footer is always at the bottom of the screen (mt-auto takes up any spare height
// above it), so the totals and pagination stay in one place however few rows a filter leaves.
// The page's text can't be selected, so a drag or double click doesn't highlight it; the tables opt
// customers' names back in.
export function ListPage({
  crumbs,
  commands,
  csv,
  notice,
  onRefresh,
  refreshing,
  filters,
  children,
  footer,
}: ListPageProps) {
  const [exportProblem, setExportProblem] = useState<string | null>(null);   // why the last export failed

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 select-none">
      <CommandBar
        onRefresh={onRefresh}
        refreshing={refreshing}
        tools={csv && <ExportCommand {...csv} onProblem={setExportProblem} />}
        className="mb-1"
      >
        {commands}
      </CommandBar>

      {exportProblem && <ExportProblem message={exportProblem} onDismiss={() => setExportProblem(null)} />}
      {notice}

      <header className="flex flex-col gap-2.5">
        <PageTitle crumbs={crumbs} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{filters}</div>
      </header>

      {children}

      <div className="mt-auto flex flex-col gap-4">{footer}</div>
    </div>
  );
}

interface ExportCommandProps extends ListExport {
  onProblem: (message: string | null) => void;   // why it failed; null when trying again
}

// Downloads the list as a CSV file: every row the filters match, on every page, with the list's columns.
// Off when no rows match, or more than one file holds (narrow the filters first). A tool, like Copy link:
// it acts on the whole list as filtered, not on rows picked from it; on a narrow bar it's just its icon.
function ExportCommand({ name, rows, noun: [one, many], load, onProblem }: ExportCommandProps) {
  const [exporting, setExporting] = useState(false);
  const tooMany = rows !== undefined && rows > MAX_EXPORT_ROWS;

  async function run() {
    setExporting(true);
    onProblem(null);
    try {
      saveFile(await load(), `${name}-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    } catch (e) {
      onProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  }

  const title =
    rows === 0 ? `No ${many} match the filters: there’s nothing to export`
    : tooMany ? `More than ${formatCount(MAX_EXPORT_ROWS)} ${many} match: narrow the filters to export them`
    : rows === undefined ? 'Download the list as a CSV file, for a spreadsheet'
    : `Download ${formatCountOf(rows, one, many)}, every page of the list, as a CSV file for a spreadsheet`;

  const label = exporting ? 'Exporting…' : 'Export CSV';
  return (
    <button
      type="button"
      onClick={run}
      disabled={exporting || rows === 0 || tooMany}
      aria-label={label}
      title={title}
      className={commandButton}
    >
      <DownloadIcon className={cn(commandIcon, exporting && 'animate-pulse motion-reduce:animate-none')} />
      <span className={toolLabel}>{label}</span>
    </button>
  );
}

function ExportProblem({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
    >
      <p>
        <span className="font-medium">The CSV file couldn’t be made.</span> {message}
      </p>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-0.5 opacity-70 hover:opacity-100">
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
