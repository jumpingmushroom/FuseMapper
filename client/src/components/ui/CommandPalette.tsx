import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Search } from 'lucide-react';
import clsx from 'clsx';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { usePanels } from '@/hooks/usePanels';
import { useRooms } from '@/hooks/useRooms';
import { useCreateDevice } from '@/hooks/useDevices';
import { useExpandedRow } from '@/stores/expandedRow';
import { InsertFlow, type InsertFlowResult } from './InsertFlow';
import type { PanelWithRows } from '@fusemapper/shared';

interface CommandPaletteProps {
  currentPanel: PanelWithRows | null;
}

type Mode = 'insert' | 'jump';

interface JumpHit {
  kind: 'panel' | 'fuse' | 'room';
  id: string;
  label: string;
  sub?: string;
  panelId?: string;
  rowId?: string | null;
}

export function CommandPalette({ currentPanel }: CommandPaletteProps) {
  const open = useCommandPalette(s => s.open);
  const close = useCommandPalette(s => s.close);
  const [mode, setMode] = useState<Mode>('insert');
  const [jumpQuery, setJumpQuery] = useState('');
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  const navigate = useNavigate();
  const expand = useExpandedRow(s => s.expand);
  const { data: panels = [] } = usePanels();
  const { data: rooms = [] } = useRooms();
  const createDevice = useCreateDevice(currentPanel?.id);

  // Reset state when closed
  useEffect(() => {
    if (!open) {
      setMode('insert');
      setJumpQuery('');
    }
  }, [open]);

  // Close on Escape and keep Tab focus trapped inside the dialog (Tab moves
  // focus normally; switch modes with the Insert / Jump buttons).
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter(el => !el.hasAttribute('disabled'));
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, close]);

  // Save/restore focus around the palette lifecycle.
  useEffect(() => {
    if (open) {
      previouslyFocused.current = document.activeElement as HTMLElement | null;
    } else {
      previouslyFocused.current?.focus?.();
    }
  }, [open]);

  const handleInsertComplete = useCallback(async (result: InsertFlowResult) => {
    await createDevice.mutateAsync({
      fuseId: result.fuseId,
      name: result.preset.name,
      icon: result.preset.icon,
      category: result.preset.category,
      estimatedWattage: result.preset.estimatedWattage,
    });
    close();
  }, [createDevice, close]);

  // Build jump hits
  const jumpHits: JumpHit[] = [];
  const q = jumpQuery.toLowerCase();
  if (q) {
    for (const panel of panels) {
      if (panel.name.toLowerCase().includes(q) || (panel.location ?? '').toLowerCase().includes(q)) {
        jumpHits.push({ kind: 'panel', id: panel.id, label: panel.name, sub: panel.location ?? undefined });
      }
      for (const fuse of panel.fuses ?? []) {
        if ((fuse.label ?? '').toLowerCase().includes(q)) {
          jumpHits.push({ kind: 'fuse', id: fuse.id, label: fuse.label ?? `Circuit ${fuse.slotNumber}`, sub: panel.name, panelId: panel.id, rowId: fuse.rowId });
        }
      }
      if (jumpHits.length >= 20) break;
    }
    for (const room of rooms) {
      if (room.name.toLowerCase().includes(q) || (room.code ?? '').toLowerCase().includes(q)) {
        jumpHits.push({ kind: 'room', id: room.id, label: room.name, sub: room.code ?? undefined });
      }
      if (jumpHits.length >= 20) break;
    }
  }

  const handleJumpHit = (hit: JumpHit) => {
    if (hit.kind === 'panel') {
      navigate(`/panels/${hit.id}`);
    } else if (hit.kind === 'fuse' && hit.panelId) {
      navigate(`/panels/${hit.panelId}`);
      if (hit.rowId) expand(hit.rowId);
    } else if (hit.kind === 'room') {
      navigate('/rooms');
    }
    close();
  };

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] bg-black/40"
      onClick={e => { if (e.target === overlayRef.current) close(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="card-surface w-full max-w-lg mx-4 shadow-xl flex flex-col overflow-hidden"
        style={{ maxHeight: '70vh' }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-hairline">
          <div className="flex gap-1">
            <button
              type="button"
              className={clsx('btn-sm px-3 rounded', mode === 'insert' ? 'btn-primary' : 'btn-ghost')}
              onClick={() => setMode('insert')}
            >
              Insert
            </button>
            <button
              type="button"
              className={clsx('btn-sm px-3 rounded', mode === 'jump' ? 'btn-primary' : 'btn-ghost')}
              onClick={() => setMode('jump')}
            >
              Jump
            </button>
          </div>
          <span className="text-xs text-ink-muted ml-auto">Insert / Jump</span>
          <button type="button" aria-label="Close dialog" className="btn-ghost btn-sm" onClick={close}>
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {mode === 'insert' ? (
            currentPanel === null ? (
              <p className="text-sm text-ink-muted py-4 text-center">Open a panel to insert devices.</p>
            ) : (
              <InsertFlow panel={currentPanel} onComplete={handleInsertComplete} onCancel={close} />
            )
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 input px-3 py-2">
                <Search size={14} className="text-ink-muted shrink-0" />
                <input
                  autoFocus
                  className="flex-1 bg-transparent outline-none text-sm"
                  placeholder="Search panels, circuits, rooms…"
                  value={jumpQuery}
                  onChange={e => setJumpQuery(e.target.value)}
                />
              </div>
              {jumpQuery && (
                <div className="flex flex-col gap-0.5 mt-1">
                  {jumpHits.map(hit => (
                    <button
                      key={`${hit.kind}-${hit.id}`}
                      type="button"
                      className="flex items-center gap-3 px-3 py-2 rounded text-left hover:bg-surface-hover focus-ring"
                      onClick={() => handleJumpHit(hit)}
                    >
                      <span className="text-xs text-ink-muted uppercase w-12 shrink-0">{hit.kind}</span>
                      <span className="text-sm text-ink">{hit.label}</span>
                      {hit.sub && <span className="text-xs text-ink-muted ml-auto truncate max-w-32">{hit.sub}</span>}
                    </button>
                  ))}
                  {jumpHits.length === 0 && (
                    <p className="text-sm text-ink-muted py-4 text-center">No results for "{jumpQuery}"</p>
                  )}
                </div>
              )}
              {!jumpQuery && (
                <p className="text-sm text-ink-muted py-4 text-center">Type to search…</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
