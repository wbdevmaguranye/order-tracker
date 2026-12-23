import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { CopyButton } from './CopyButton';

// One column of a DataTable.
export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'right';     // numbers: right-aligned, in tabular figures
  grow?: boolean;      // takes the width left over (one column a table); the others fit their content
  className?: string;  // more classes for the column's cells, e.g. a quieter colour
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => number;
  loading: boolean;                 // first load: show placeholder rows
  busy?: boolean;                   // a later page or filter is loading: dim the old rows
  selectedKey?: number | null;      // the highlighted row
  onSelect?: (key: number) => void; // a row was clicked once
  onOpen?: (row: T) => void;        // a row was double-clicked
  firstRowNumber?: number;          // the # of the first row: numbering carries on across pages
  emptyText: string;                // when no rows match
  className?: string;
}

// The table's colours, each with its light and dark value, kept together so they are easy to adjust.
const colors = {
  // Grid lines between rows and columns: --grid, a see-through grey so the lines look the same on
  // white and on shaded rows.
  grid: '[--grid:color-mix(in_oklab,var(--color-gray-200)_70%,transparent)] dark:[--grid:color-mix(in_oklab,var(--color-gray-700)_45%,transparent)]',
  // Every other row is shaded; the row under the pointer a little more.
  row: 'even:bg-gray-50 hover:bg-gray-100 dark:even:bg-gray-800/40 dark:hover:bg-gray-800/80',
  // The selected row, in the brand orange. In dark mode the tint stays light and the outline carries the
  // orange: a stronger orange tint on the dark blue background turns brown.
  selected:
    'bg-orange-50 outline -outline-offset-1 outline-orange-300 dark:bg-orange-500/10 dark:outline-orange-500/80',
};

// The header's lines and every column line are inset shadows, not borders: with collapsed table borders
// a border stays behind when the sticky header moves, a shadow moves with it. Drawing the column lines
// the same way in the header and the body keeps them in line. The lines between body rows are borders.
// Cells never wrap, so each column is as wide as its content; the grow column takes whatever width is
// left over.
const th =
  'whitespace-nowrap px-4 py-3 font-medium shadow-[inset_0_-1px_0_var(--grid)] not-first:shadow-[inset_1px_0_0_var(--grid),inset_0_-1px_0_var(--grid)]';
const td = 'whitespace-nowrap px-4 py-3 not-first:shadow-[inset_1px_0_0_var(--grid)]';

// A value with a copy button after it. The button shows on the row under the pointer, on the selected
// row and on keyboard focus, and always on a touch screen, which has no pointer to hover with. Hidden,
// it still takes its space, so the columns don't change width when it appears.
export function Copyable({ value, label, children }: { value: string; label: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      <CopyButton
        value={value}
        label={label}
        className="opacity-0 group-hover:opacity-100 group-data-selected:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
      />
    </span>
  );
}

// The look of every list in the app: a # column, grid lines, shaded rows, a sticky header and a selected
// row. One click selects a row, a double click opens it.
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  busy = false,
  selectedKey = null,
  onSelect,
  onOpen,
  firstRowNumber = 1,
  emptyText,
  className,
}: DataTableProps<T>) {
  const columnCount = columns.length + 1; // and the # column

  return (
    // The card is as tall as its rows, up to the room it is given; past that the rows scroll under the
    // sticky header. So a short result has no empty space under its last row.
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900',
        colors.grid,
        className,
      )}
    >
      <div className={cn('scrollbar min-h-0 overflow-auto transition-opacity', busy && 'opacity-60')}>
        <table className="min-w-full text-sm">
          <thead className="sticky top-0 z-10 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            <tr>
              <th className={cn(th, 'text-right')}>#</th>
              {columns.map(c => (
                <th key={c.header} className={cn(th, c.align === 'right' && 'text-right', c.grow && 'w-full')}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-(--grid)">
            {loading ? (
              Array.from({ length: 8 }, (_, i) => (
                <tr key={i}>
                  <td colSpan={columnCount} className={td}>
                    <div className="h-4 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
                  </td>
                </tr>
              ))
            ) : !rows || rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="px-4 py-12 text-center text-gray-500 dark:text-gray-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row, index) => {
                const key = rowKey(row);
                const selected = key === selectedKey;
                return (
                  <tr
                    key={key}
                    onClick={() => onSelect?.(key)}
                    onDoubleClick={() => onOpen?.(row)}
                    data-selected={selected || undefined}
                    className={cn('group cursor-pointer', selected ? colors.selected : colors.row)}
                  >
                    {/* The row's place in the list, for counting only: it changes with the page and the
                        filter, so it identifies nothing. */}
                    <td className={cn(td, 'text-right tabular-nums text-gray-400 dark:text-gray-500')}>
                      {(firstRowNumber + index).toLocaleString('en-GB')}
                    </td>
                    {columns.map(c => (
                      <td key={c.header} className={cn(td, c.align === 'right' && 'text-right tabular-nums', c.className)}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
