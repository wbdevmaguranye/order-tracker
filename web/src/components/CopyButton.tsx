import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';
import { CheckIcon, CopyIcon } from './icons';

interface CopyButtonProps {
  value: string; // the text that goes on the clipboard
  label: string; // what it is, for the tooltip and screen readers, e.g. "order number"
  className?: string;
}

// A small button that copies a value to the clipboard, then shows a tick for a moment.
export function CopyButton({ value, label, className }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed'); // no clipboard access, e.g. on a page not served over https
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 1500);
  };

  const message = state === 'copied' ? 'Copied' : state === 'failed' ? "Couldn't copy" : `Copy ${label}`;

  return (
    <button
      type="button"
      title={message}
      aria-label={state === 'idle' ? `Copy ${label} ${value}` : message}
      // The button sits in a clickable table row: its clicks must not select or open the row.
      onClick={e => {
        e.stopPropagation();
        void copy();
      }}
      onDoubleClick={e => e.stopPropagation()}
      className={cn(
        'shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:text-gray-500 dark:hover:bg-gray-700 dark:hover:text-gray-200',
        className,
        // While the tick shows, the button stays visible even if the pointer has moved off the row.
        state === 'copied' && 'text-green-600 opacity-100 dark:text-green-400',
        state === 'failed' && 'text-red-600 opacity-100 dark:text-red-400',
      )}
    >
      {state === 'copied' ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
    </button>
  );
}
