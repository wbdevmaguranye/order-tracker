import { useState } from 'react';
import { cn } from '../lib/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const buttonClass =
  'rounded-md border border-gray-300 bg-white px-3 py-1.5 font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800';

const currentClass =
  'border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-50 dark:border-orange-500/80 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/10';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// How far a click on a gap (…) jumps.
const JUMP = 5;

type Gap = 'back' | 'forward'; 


function pageItems(page: number, totalPages: number): (number | Gap)[] {
  if (totalPages <= 7) return range(1, totalPages);
  if (page <= 4) return [...range(1, 5), 'forward', totalPages];
  if (page >= totalPages - 3) return [1, 'back', ...range(totalPages - 4, totalPages)];
  return [1, 'back', page - 1, page, page + 1, 'forward', totalPages];
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600 dark:text-gray-400"
      aria-label="Pagination"
    >
      <label className="flex items-center gap-2 whitespace-nowrap">
        Page
        <PageInput page={page} totalPages={totalPages} onPageChange={onPageChange} />
        of {totalPages.toLocaleString('en-GB')}
      </label>

      <div className="flex items-center gap-1.5">
        <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </button>

        {/* The numbers need room: on a narrow screen there are only Previous, Next and the page box. */}
        <div className="hidden items-center gap-1.5 sm:flex">
          {pageItems(page, totalPages).map(item =>
            typeof item === 'string' ? (
              <button
                key={item}
                type="button"
                title={item === 'back' ? `Back ${JUMP} pages` : `Forward ${JUMP} pages`}
                aria-label={item === 'back' ? `Back ${JUMP} pages` : `Forward ${JUMP} pages`}
                className={cn(buttonClass, 'group min-w-9 px-2')}
                onClick={() =>
                  onPageChange(item === 'back' ? Math.max(page - JUMP, 1) : Math.min(page + JUMP, totalPages))
                }
              >
                <span className="group-hover:hidden group-focus-visible:hidden">…</span>
                <span className="hidden group-hover:inline group-focus-visible:inline">
                  {item === 'back' ? '«' : '»'}
                </span>
              </button>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item}`}
                aria-current={item === page ? 'page' : undefined}
                className={cn(buttonClass, 'min-w-9 px-2 tabular-nums', item === page && currentClass)}
                onClick={() => item !== page && onPageChange(item)}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          className={buttonClass}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}

interface PageInputProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function PageInput({ page, totalPages, onPageChange }: PageInputProps) {
  const [draft, setDraft] = useState(String(page));

  const [shownPage, setShownPage] = useState(page);
  if (page !== shownPage) {
    setShownPage(page);
    setDraft(String(page));
  }

  const commit = () => {
    const typed = Number.parseInt(draft, 10);
    if (Number.isNaN(typed)) {
      setDraft(String(page));
      return;
    }
    const next = Math.min(Math.max(typed, 1), totalPages);
    setDraft(String(next));
    if (next !== page) onPageChange(next);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label="Page number"
      value={draft}
      onChange={e => setDraft(e.target.value.replace(/\D/g, ''))}
      onKeyDown={e => {
        if (e.key === 'Enter') {
          commit();
          const input = e.currentTarget;
          requestAnimationFrame(() => input.select());
        }
        if (e.key === 'Escape') setDraft(String(page));
      }}
      onBlur={commit}
      onFocus={e => e.target.select()}
      className="w-16 rounded-md border border-gray-300 bg-white px-2 py-1 text-center text-sm text-gray-900 tabular-nums dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
    />
  );
}
