import { useEffect } from 'react';
import { useLastMutation } from '@/stores/lastMutation';
import { X } from 'lucide-react';
import clsx from 'clsx';

export function UndoToast() {
  const pending = useLastMutation(s => s.pending);
  const clear = useLastMutation(s => s.clear);
  const record = useLastMutation(s => s.record);

  useEffect(() => {
    if (!pending) return;
    const ms = Math.max(0, pending.expiresAt - Date.now());
    const t = setTimeout(clear, ms);
    return () => clearTimeout(t);
  }, [pending, clear]);

  if (!pending) return null;

  // Clear first, so a second click cannot run it twice and a newer toast survives.
  const run = async (action: () => void | Promise<void>) => {
    clear();
    try {
      await action();
    } catch (e) {
      record({ kind: 'error', message: e instanceof Error ? e.message : 'Something went wrong', retry: action });
    }
  };

  return (
    <div
      role="status"
      className={clsx(
        'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 card-surface shadow-md',
        'px-4 py-3 min-w-[320px] flex items-center gap-4 transition-transform',
        pending.kind === 'error' && 'border-status-danger/40 bg-red-50',
      )}
    >
      <span className="text-sm text-ink flex-1">{pending.message}</span>
      {pending.kind === 'success' && pending.undo ? (
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => run(pending.undo!)}
        >
          Undo
        </button>
      ) : pending.kind === 'error' && pending.retry ? (
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={() => run(pending.retry!)}
        >
          Retry
        </button>
      ) : null}
      <button type="button" aria-label="Dismiss" className="btn-ghost btn-sm" onClick={clear}>
        <X size={14} />
      </button>
    </div>
  );
}
