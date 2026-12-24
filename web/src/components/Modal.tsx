import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { XIcon } from './icons';

interface ModalProps {
  title: string;
  description?: ReactNode;   // a quieter line under the title: what it's about ("Order 1047, for Dynamo plc")
  children: ReactNode;       // the boxes to fill in, or what's about to happen
  actions: ReactNode;        // the buttons at the foot: Cancel, then the one that does it (type="submit")
  error?: string | null;     // why the last try failed, above the buttons
  onSubmit: () => void;
  onClose: () => void;       // Escape, ×, Cancel or a click outside: the opener stops showing the modal
  busy?: boolean;            // saving: Escape and × don't close it meanwhile
  size?: 'md' | 'lg';
  // Lets a dropdown (a product picker) show past the modal's foot. Only for short modals: the modal
  // then can't scroll on a small screen.
  overflowVisible?: boolean;
}

// A form over the page: a title (with ×), the form's content, then its buttons on a shaded foot. The
// browser's own modal <dialog>: the page behind can't be used meanwhile, Tab stays inside, and Escape
// or a click outside closes it. It's open while mounted. It starts on the element marked data-autofocus (or the first box
// inside it), and when it goes, the cursor goes back to what opened it.
export function Modal({
  title,
  description,
  children,
  actions,
  error,
  onSubmit,
  onClose,
  busy = false,
  size = 'md',
  overflowVisible = false,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  // A click on the dimmed page round the modal closes it, as Cancel does (not while saving). Only one
  // pressed out there too: a drag from a box inside (selecting its text) that lets go outside doesn't.
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {   // (React's dev double run would open it twice)
      opener.current = document.activeElement;
      dialog.showModal();
      const start = dialog.querySelector<HTMLElement>('[data-autofocus]');
      const box = start?.matches('input, select, textarea, button') ? start : start?.querySelector<HTMLElement>('input, select, textarea, button');
      box?.focus();
    }
    // Taken away by the opener (Cancel, or saved): back to what opened it, as the browser does when it
    // closes the modal itself. (While the modal is still up, the page is inert and this does nothing.)
    return () => {
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={e => { if (busy) e.preventDefault(); }}   // Escape: not while saving
      onClose={onClose}
      onPointerDown={e => { pressedOutside.current = outside(e); }}
      onClick={e => {
        if (pressedOutside.current && outside(e) && !busy) onClose();
        pressedOutside.current = false;
      }}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-lg border border-gray-200 bg-white p-0 text-gray-900 shadow-xl backdrop:bg-black/50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-100',
        size === 'lg' ? 'max-w-2xl' : 'max-w-xl',
        overflowVisible && 'overflow-visible',
      )}
    >
      <form
        onSubmit={e => {
          e.preventDefault();
          if (!busy) onSubmit();
        }}
      >
        <div className="flex items-start gap-4 border-b border-gray-200 px-6 pt-5 pb-4 dark:border-gray-800">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            title="Close"
            className="-mt-1 -mr-2 rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <XIcon className="size-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5 text-sm">{children}</div>

        {error && (
          <p role="alert" className="mx-6 mb-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 rounded-b-lg border-t border-gray-200 bg-gray-50 px-6 py-4 dark:border-gray-800 dark:bg-gray-950/50 [&>button]:px-4 [&>button]:py-2">
          {actions}
        </div>
      </form>
    </dialog>
  );
}

// Whether a press was on the dimmed page round the modal: on the <dialog> itself (not something in it,
// such as a list showing past its foot) and outside its box.
function outside(e: MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const box = e.currentTarget.getBoundingClientRect();
  return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
}
