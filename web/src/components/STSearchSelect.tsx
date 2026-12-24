import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { cn } from '../lib/cn';
import { CheckIcon, ChevronDownIcon, XIcon } from './icons';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string; // quieter detail beside the label in the list, e.g. an order's customer
}

interface STSearchSelectProps {
  label: string;        // names the box for screen readers
  placeholder?: string; // shown while nothing is chosen, e.g. "All"
  selected: SelectOption[];
  onChange: (selected: SelectOption[]) => void;
  // Where the choices come from: a fixed list, narrowed as you type...
  options?: SelectOption[];
  // ...or a search, run as you type (a moment after the last key press).
  loadOptions?: (search: string) => Promise<SelectOption[]>;
  // Turns pasted text into several choices at once, e.g. a list of order numbers. Returns null to
  // paste the text into the box as usual.
  parsePaste?: (text: string) => SelectOption[] | null;
  maxChips?: number; // most chosen values shown in the box (fewer if they don't fit); the rest show as "+N"
  single?: boolean;  // one choice only: picking another replaces it, and the list closes
  openOnFocus?: boolean; // the list opens when the box gets the cursor, e.g. put there once the choices are ready
  inputMode?: 'text' | 'numeric';
  tall?: boolean;     // as tall as a form's text boxes (in a modal, say); otherwise compact, for a filter row
  className?: string; // the box's width
}

const DELAY = 250; // ms after the last key press before searching

// A dropdown you can type in to find choices, and pick several from. The chosen values show as chips
// in the box; the list marks them with a tick, and with nothing typed lists them first, so they can be
// unticked. Keyboard: arrows move, Enter ticks or unticks, Escape clears the typing or closes the list,
// Backspace in an empty box removes the last chip.
export function STSearchSelect({
  label,
  placeholder,
  selected,
  onChange,
  options,
  loadOptions,
  parsePaste,
  maxChips = 2,
  single = false,
  openOnFocus = false,
  inputMode = 'text',
  tall = false,
  className,
}: STSearchSelectProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0); // the highlighted row in the list
  const [results, setResults] = useState<SelectOption[]>([]);
  const [resultsFor, setResultsFor] = useState<string | null>(null); // the search `results` answer
  const [loading, setLoading] = useState(false);
  // Enter was pressed while the list still showed the answer to earlier typing: it means the top result
  // for what's typed now, picked when that comes (not the top of the old list, a different product).
  const pickWhenFound = useRef(false);
  const toggleRef = useRef<(o: SelectOption) => void>(() => {});

  const search = query.trim();
  const isSelected = (o: SelectOption) => selected.some(s => s.value === o.value);
  // Searching (loadOptions): the list on show is for earlier typing until the answer for this comes.
  const stale = !options && resultsFor !== search;

  // The latest loadOptions, without searching again whenever the parent re-renders.
  const loadRef = useRef(loadOptions);
  useEffect(() => {
    loadRef.current = loadOptions;
  });

  useEffect(() => {
    if (!open || !loadRef.current) return;
    let ignore = false; // a slow, stale answer must not replace a newer one
    const timer = window.setTimeout(
      () => {
        setLoading(true);
        loadRef.current!(search)
          .then(found => {
            if (ignore) return;
            setResults(found);
            setResultsFor(search);
            if (pickWhenFound.current && found[0]) toggleRef.current(found[0]);
            pickWhenFound.current = false;
          })
          .catch(() => {
            if (ignore) return;
            setResults([]);
            setResultsFor(search);
            pickWhenFound.current = false;
          })
          .finally(() => !ignore && setLoading(false));
      },
      search ? DELAY : 0, // opening the list: no need to wait
    );
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [open, search]);

  // Close when a click lands outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const found = options
    ? options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()))
    : results;
  // With nothing typed, the chosen values come first, so they can be unticked even when they aren't
  // among the first results.
  const chosenFirst = search === '' && selected.length > 0;
  const visible = chosenFirst ? [...selected, ...found.filter(o => !isSelected(o))] : found;
  const activeIndex = Math.min(active, visible.length - 1);

  // Keep the highlighted row in view as the arrows move it.
  useEffect(() => {
    if (open && activeIndex >= 0) document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex, listId]);

  function close() {
    setOpen(false);
    setQuery('');
    setActive(0);
    pickWhenFound.current = false;
  }

  const toggle = (o: SelectOption) => {
    if (single) {
      onChange(isSelected(o) ? [] : [o]);
      close();
    } else onChange(isSelected(o) ? selected.filter(s => s.value !== o.value) : [...selected, o]);
  };
  // For a pick made when a search's answer comes: the toggle of then, with the choices as they are then.
  useEffect(() => {
    toggleRef.current = toggle;
  });

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) setOpen(true);
        else setActive(Math.min(activeIndex + 1, visible.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive(Math.max(activeIndex - 1, 0));
        break;
      case 'Enter':
        if (!open) break;
        if (stale && search) {
          e.preventDefault();
          pickWhenFound.current = true;
        } else if (visible[activeIndex]) {
          e.preventDefault();
          toggle(visible[activeIndex]);
        }
        break;
      case 'Escape':
        // Used up here when there's typing to clear or a list to close, so a modal round the box stays
        // open; with neither, it's left to close the modal.
        if (query || open) e.preventDefault();
        pickWhenFound.current = false;
        if (query) setQuery('');
        else close();
        break;
      case 'Backspace':
        if (!query && selected.length > 0) onChange(selected.slice(0, -1));
        break;
      case 'Tab':
        close();
        break;
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = parsePaste?.(e.clipboardData.getData('text'));
    if (!pasted) return;
    e.preventDefault();
    const added = pasted.filter(o => !isSelected(o));
    if (added.length > 0) onChange([...selected, ...added]);
    setQuery('');
  };

  // A click anywhere on the box (not on a chip's ×) puts the cursor in it and opens the list.
  const onBoxMouseDown = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.target !== inputRef.current) e.preventDefault();
    inputRef.current?.focus();
    setOpen(true);
  };

  // How many chips fit beside the typing space. Measured before the browser paints: start from
  // maxChips and drop one at a time while the row overflows. Starts again when the choices or the
  // row's width change.
  const chipsRef = useRef<HTMLDivElement>(null);
  const [rowWidth, setRowWidth] = useState(0);
  const [fit, setFit] = useState(maxChips);
  const fitKey = [maxChips, rowWidth, ...selected.map(o => `${o.value}\t${o.label}`)].join('\n');
  const [fitFor, setFitFor] = useState(fitKey);
  if (fitFor !== fitKey) {
    setFitFor(fitKey);
    setFit(maxChips);
  }
  useLayoutEffect(() => {
    const row = chipsRef.current;
    if (row && fit > 0 && row.scrollWidth > row.clientWidth) setFit(fit - 1);
  }, [fit, fitKey]);
  useEffect(() => {
    const row = chipsRef.current;
    if (!row) return;
    const observer = new ResizeObserver(() => setRowWidth(row.clientWidth));
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const chips = selected.slice(0, Math.min(fit, maxChips));
  const more = selected.slice(chips.length);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <div
        onMouseDown={onBoxMouseDown}
        className={cn(
          'flex w-full cursor-text items-center gap-1 rounded-md border border-gray-300 bg-white text-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30 dark:border-gray-700 dark:bg-gray-900',
          tall ? 'min-h-9.5 px-2 py-1' : 'min-h-7 px-1.5 py-0.5',
        )}
      >
        {/* The chips and the typing space; the clear button and chevron stay outside it, so they never get pushed out of the box. */}
        <div ref={chipsRef} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-clip">
          {chips.map(o => (
            <span
              key={o.value}
              className={cn(
                'inline-flex items-center gap-0.5 rounded bg-gray-100 py-0.5 pr-0.5 pl-1.5 text-xs font-medium text-gray-800 dark:bg-gray-800 dark:text-gray-200',
                // One choice: it can have the box (an address is long); several share it.
                single ? 'min-w-0 shrink' : 'max-w-32 shrink-0',
              )}
            >
              <span className="truncate">{o.label}</span>
              <button
                type="button"
                aria-label={`Remove ${o.label}`}
                onClick={() => toggle(o)}
                className="shrink-0 rounded p-0.5 text-gray-500 hover:bg-gray-200 hover:text-gray-800 dark:hover:bg-gray-700 dark:hover:text-gray-100"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          ))}
          {more.length > 0 && (
            <span
              title={more.map(o => o.label).join(', ')}
              className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-gray-600 dark:bg-gray-800 dark:text-gray-300"
            >
              {chips.length > 0 ? `+${more.length}` : `${more.length} selected`}
            </span>
          )}

          <input
            ref={inputRef}
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && visible[activeIndex] ? `${listId}-${activeIndex}` : undefined}
            inputMode={inputMode}
            value={query}
            placeholder={selected.length > 0 ? '' : placeholder}
            onChange={e => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
              pickWhenFound.current = false;   // Enter was for what was typed before
            }}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onFocus={() => openOnFocus && setOpen(true)}
            className="h-5 w-full min-w-6 flex-1 bg-transparent px-1 py-0 text-gray-900 outline-none placeholder:text-gray-500 dark:text-gray-100 dark:placeholder:text-gray-400"
          />
        </div>

        {selected.length > 0 && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            title="Clear"
            onClick={() => onChange([])}
            className="shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <XIcon className="size-3.5" />
          </button>
        )}
        <ChevronDownIcon className={cn('size-4 shrink-0 text-gray-400 transition-transform', open && 'rotate-180')} />
      </div>

      {open && (
        <div className="absolute top-full left-0 z-30 mt-1 w-full min-w-64 rounded-md border border-gray-200 bg-white py-1 text-sm shadow-lg dark:border-gray-700 dark:bg-gray-900">
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            aria-multiselectable={!single}
            aria-busy={stale && !!search}
            // Faded while it's the answer to earlier typing.
            className={cn('scrollbar max-h-72 overflow-auto', stale && search && 'opacity-60')}
          >
            {visible.map((o, i) => {
              const chosen = isSelected(o);
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={chosen}
                  onMouseDown={e => e.preventDefault()} // keep the cursor in the box
                  onMouseMove={() => i !== activeIndex && setActive(i)}
                  onClick={() => toggle(o)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 px-3 py-1.5',
                    i === activeIndex && 'bg-gray-100 dark:bg-gray-800',
                    // A line under the chosen values, where the other results start.
                    chosenFirst && i === selected.length && 'border-t border-gray-200 dark:border-gray-700',
                  )}
                >
                  <CheckIcon className={cn('size-3.5 shrink-0 text-orange-500', !chosen && 'invisible')} />
                  <span className="truncate text-gray-900 dark:text-gray-100">{o.label}</span>
                  {o.hint && <span className="ml-auto truncate pl-3 text-xs text-gray-500 dark:text-gray-400">{o.hint}</span>}
                </li>
              );
            })}
          </ul>
          {visible.length === 0 && (
            <p className="px-3 py-2 text-gray-500 dark:text-gray-400">{loading ? 'Searching…' : 'No matches'}</p>
          )}
        </div>
      )}
    </div>
  );
}
