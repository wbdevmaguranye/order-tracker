import { format } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { MAX_EXPORT_ROWS, saveFile } from '../lib/download';
import { formatCount, formatCountOf } from '../lib/format';
import { CommandBar, commandIcon, toolButton } from './CommandBar';
import { DownloadIcon, XIcon } from './icons';
import { Breadcrumb, type Crumb } from './Breadcrumb';

// What a row of a list is: ['order', 'orders'].
type Noun = [one: string, many: string];

// A list's CSV file: what Export CSV downloads.
export interface ListExport {
  name: string;                          // the file's name before the date: orders → orders-2026-12-23.csv
  load: () => Promise<Blob>;             // the file, from the API: every row the filters match
}

interface ListPageProps {
  title: string;             // the page's name, as its heading for screen readers: Orders, Order items
  crumbs: Crumb[];           // where it is, at the top: Orders › List
  rows: number | undefined;  // how many rows the filters match, on every page (undefined: not loaded yet)
  noun: Noun;
  commands?: ReactNode;      // the page's commands, on the command bar
  selection?: ReactNode;     // rows are ticked: the selection bar, after the commands and tools
  csv?: ListExport;          // an Export CSV tool, before Copy link
  notice?: ReactNode;        // a message under the command bar, such as what a command did
  onRefresh: () => void;     // load the list and its totals again
  refreshing: boolean;
  filters: ReactNode;
  children: ReactNode;       // the table, or an error panel
  footer: ReactNode;         // the totals and pagination
}

// The layout of a list page (orders, items, customers, products). It fills the content area: from the top,
// a white strip with the breadcrumb (level with the app's name in the sidebar) and, under a line, the
// commands, tools and any selection bar; then any notice, the filters in a box of their own, the table in
// its box, then the totals and pagination, which say how many rows match. Each part is set apart by a line
// or its own box, not by colour. The table is as tall as its rows, and scrolls when they don't fit. The
// footer is always at the bottom of the screen (mt-auto takes up any spare height above it), so the totals
// and pagination stay in one place however few rows a filter leaves.
// The page's text can't be selected, so a drag or double click doesn't highlight it; the tables opt
// customers' names back in.
export function ListPage({
  title,
  crumbs,
  rows,
  noun,
  commands,
  selection,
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
      <h1 className="sr-only">{title}</h1>
      <CommandBar
        inline
        onRefresh={onRefresh}
        refreshing={refreshing}
        selection={selection}
        tools={csv && <ExportCommand {...csv} rows={rows} noun={noun} onProblem={setExportProblem} />}
        heading={<Breadcrumb crumbs={crumbs} />}
        className="mb-1"
      >
        {commands}
      </CommandBar>

      {exportProblem && <ExportProblem message={exportProblem} onDismiss={() => setExportProblem(null)} />}
      {notice}

      {/* The filters, in a box like the table's, so they read as their own part of the page. */}
      <search className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
        {filters}
      </search>

      {children}

      <div className="mt-auto flex flex-col gap-4">{footer}</div>
    </div>
  );
}

interface ExportCommandProps extends ListExport {
  rows: number | undefined;
  noun: Noun;
  onProblem: (message: string | null) => void;   // why it failed; null when trying again
}

// Downloads the list as a CSV file: every row the filters match, on every page, with the list's columns.
// Off when no rows match, or more than one file holds (narrow the filters first). A tool, like Copy link:
// it acts on the whole list as filtered, not on rows picked from it. Just its icon, so the tooltip starts
// with its name.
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
    exporting ? 'Exporting…'
    : rows === 0 ? `Export CSV: no ${many} match the filters, so there’s nothing to export`
    : tooMany ? `Export CSV: more than ${formatCount(MAX_EXPORT_ROWS)} ${many} match. Narrow the filters to export them`
    : rows === undefined ? 'Export CSV: download the list as a file for a spreadsheet'
    : `Export CSV: download ${formatCountOf(rows, one, many)}, every page of the list, as a file for a spreadsheet`;

  return (
    <button
      type="button"
      onClick={run}
      disabled={exporting || rows === 0 || tooMany}
      aria-label={exporting ? 'Exporting…' : 'Export CSV'}
      title={title}
      className={toolButton}
    >
      <DownloadIcon className={cn(commandIcon, exporting && 'animate-pulse motion-reduce:animate-none')} />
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
