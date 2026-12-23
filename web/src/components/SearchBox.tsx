import { useEffect, useRef, useState } from 'react';
import { SearchIcon, XIcon } from './icons';

interface SearchBoxProps {
  value: string;                     // the search in force
  onSearch: (value: string) => void; // called once typing pauses, with the trimmed text
  label: string;                     // for screen readers
  placeholder?: string;
}

const DELAY = 300; // ms after the last key press

// A search box that searches as you type, once typing pauses rather than on every key press.
// Enter searches straight away, Escape or the × clears it.
export function SearchBox({ value, onSearch, label, placeholder }: SearchBoxProps) {
  const [draft, setDraft] = useState(value);

  // When the search changes from outside (the back button, Clear filters), show it.
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(value);
  }

  // The latest onSearch, without restarting the timer whenever the parent re-renders.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  useEffect(() => {
    if (draft.trim() === value) return;
    const timer = window.setTimeout(() => onSearchRef.current(draft.trim()), DELAY);
    return () => window.clearTimeout(timer);
  }, [draft, value]);

  const clear = () => {
    setDraft('');
    if (value) onSearch('');
  };

  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        aria-label={label}
        placeholder={placeholder}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && draft.trim() !== value) onSearch(draft.trim());
          if (e.key === 'Escape') clear();
        }}
        className="w-64 rounded-md border border-gray-300 bg-white py-1.5 pr-8 pl-8 text-sm text-gray-900 placeholder:text-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500"
      />
      {draft && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onClick={clear}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </div>
  );
}
