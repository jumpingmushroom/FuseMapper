import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLastMutation } from '@/stores/lastMutation';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
};

export function Modal({ open, ...props }: ModalProps) {
  if (!open) return null;
  return <OpenModal {...props} />;
}

function OpenModal({ onClose, title, children, size = 'md' }: Omit<ModalProps, 'open'>) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape, backdrop and X must not silently throw away typed data.
  const requestClose = useCallback(() => {
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    // React's autoFocus has already run; only step in when nothing took focus.
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current!;
    if (!panel.contains(opener)) {
      const first = bodyRef.current!.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panel).focus();
    }
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      if (opener && !panel.contains(opener)) opener.focus();
    };
  }, []);

  // A toast would sit behind this dialog, so take over errors raised while it is open.
  useEffect(() => useLastMutation.subscribe(({ pending, clear }) => {
    if (pending?.kind !== 'error') return;
    setError(pending.message);
    clear();
  }), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const panel = panelRef.current!;
      const active = document.activeElement;
      // Focus falls back to <body> when a focused button unmounts; still ours.
      const lost = active === document.body;
      if (!lost && !panel.contains(active)) return;
      if (e.key === 'Escape') {
        requestClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (lost || active === first || active === panel)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (lost || active === last)) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [requestClose]);

  // Render through a portal on document.body so clicks inside the modal
  // (Cancel/X/backdrop) never bubble to an ancestor click handler — e.g. the
  // click-to-open container that wraps compact device cards.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
    >
      <div className="fixed inset-0 bg-black/50" data-testid="modal-backdrop" onClick={requestClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`relative bg-white rounded-xl shadow-xl w-full ${sizeClasses[size]} max-h-[90vh] overflow-auto focus:outline-none`}
      >
        {title && (
          <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
            <button
              type="button"
              onClick={requestClose}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg focus-ring"
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>
          </div>
        )}
        {confirmDiscard && (
          <div role="alert" className="flex flex-wrap items-center gap-3 px-6 py-3 bg-amber-50 border-b border-amber-200 text-sm text-amber-900">
            <span className="flex-1">Discard your changes?</span>
            <button type="button" autoFocus className="btn-secondary btn-sm" onClick={() => setConfirmDiscard(false)}>Keep editing</button>
            <button type="button" className="btn-secondary btn-sm" onClick={onClose}>Discard</button>
          </div>
        )}
        {error && (
          <div role="alert" className="px-6 py-3 bg-red-50 border-b border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}
        <div
          ref={bodyRef}
          className="p-6"
          onChange={() => { setDirty(true); setError(null); }}
          onSubmit={() => setError(null)}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Dialog buttons that stay visible while a long form scrolls. Place last in the Modal's content. */
export function ModalActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-6 !-mb-6 px-6 py-4 bg-white border-t border-gray-200 flex items-center justify-end gap-3">
      {children}
    </div>
  );
}
