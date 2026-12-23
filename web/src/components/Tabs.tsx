import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { card } from '../lib/cards';
import { cn } from '../lib/cn';
import { formatCount } from '../lib/format';

export interface Tab<Id extends string> {
  id: Id;
  label: string;
  count?: number;   // how many things the tab holds (lines, log entries), shown beside its name
}

interface TabbedCardProps<Id extends string> {
  label: string;           // what the tabs are, for screen readers: "Order details"
  tabs: Tab<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
  children: ReactNode;     // the selected tab's content
}

// A card whose content is in tabs along its top, the selected one underlined in the brand orange. Only
// the selected tab's content is shown. Arrow keys move between the tabs and show each one, Home and End go
// to the first and last, and Tab moves on into the content.
export function TabbedCard<Id extends string>({ label, tabs, selected, onSelect, children }: TabbedCardProps<Id>) {
  const prefix = useId();
  const tabId = (id: Id) => `${prefix}-tab-${id}`;
  const panelId = `${prefix}-panel`;

  function onKeyDown(e: KeyboardEvent) {
    const at = tabs.findIndex(t => t.id === selected);
    const to =
      e.key === 'ArrowRight' ? (at + 1) % tabs.length
      : e.key === 'ArrowLeft' ? (at - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? tabs.length - 1
      : null;
    if (to === null) return;
    e.preventDefault();
    onSelect(tabs[to].id);
    document.getElementById(tabId(tabs[to].id))?.focus();
  }

  return (
    <section className={card}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1 border-b border-gray-200 px-2 dark:border-gray-800"
      >
        {tabs.map(tab => {
          const isSelected = tab.id === selected;
          return (
            <button
              key={tab.id}
              id={tabId(tab.id)}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(tab.id)}
              className={cn(
                '-mb-px inline-flex h-12 items-center gap-1.5 border-b-2 px-3 text-sm font-medium whitespace-nowrap',
                'focus-visible:rounded-t-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500',
                isSelected
                  ? 'border-orange-500 text-gray-900 dark:border-orange-400 dark:text-gray-100'
                  : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-800 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:text-gray-200',
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-xs leading-5 tabular-nums',
                    isSelected
                      ? 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
                  )}
                >
                  {formatCount(tab.count)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(selected)}
        // Reachable with Tab even when the content has nothing to focus (the timeline), so it can be read.
        tabIndex={0}
        className="@container overflow-x-auto rounded-b-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500"
      >
        {children}
      </div>
    </section>
  );
}
