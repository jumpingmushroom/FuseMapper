import { useState } from 'react';
import { Zap, ChevronRight, ArrowLeft, AlertTriangle } from 'lucide-react';
import { usePanels, usePanel } from '@/hooks/usePanels';
import { LoadBar } from '@/components/ui/LoadBar';
import { calculateLoad } from '@fusemapper/shared';
import type { PanelWithRows, RowWithFuses } from '@fusemapper/shared';

type View =
  | { kind: 'panels' }
  | { kind: 'rows'; panelId: string }
  | { kind: 'fuses'; panelId: string; rowId: string };

function countOverloadedFuses(row: RowWithFuses): number {
  return row.fuses.filter((fuse) => {
    if (!fuse.amperage) return false;
    const { status } = calculateLoad({
      fuseId: fuse.id,
      amperage: fuse.amperage,
      sockets: fuse.sockets,
      junctionBoxes: fuse.junctionBoxes,
      hardwiredDevices: fuse.hardwiredDevices,
    });
    return status === 'danger';
  }).length;
}

function rowTotalKw(row: RowWithFuses): number {
  let w = 0;
  for (const fuse of row.fuses) {
    for (const s of fuse.sockets ?? [])
      for (const d of s.devices) w += d.estimatedWattage ?? 0;
    for (const d of fuse.hardwiredDevices ?? []) w += d.estimatedWattage ?? 0;
  }
  return w / 1000;
}

// Sub-component for the rows/fuses drilldown — needs per-panel detail data
function PanelDrilldown({ view, setView }: { view: View; setView: (v: View) => void }) {
  const panelId = view.kind !== 'panels' ? view.panelId : '';
  const { data } = usePanel(panelId);
  const panel = (data ?? null) as unknown as PanelWithRows | null;

  if (view.kind === 'rows') {
    const rows = panel?.rows ?? [];
    return (
      <>
        <div className="divide-y divide-hairline">
          {rows.length === 0 && (
            <p className="p-6 text-center text-sm text-ink-muted">No rows in this panel.</p>
          )}
          {rows.map((row) => {
            const kw = rowTotalKw(row);
            const overloaded = countOverloadedFuses(row);
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => setView({ kind: 'fuses', panelId: view.panelId, rowId: row.id })}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-raised text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink truncate">
                    {row.label || `Row ${row.position + 1}`}
                  </div>
                  <div className="text-xs text-ink-muted mono mt-0.5">
                    {row.fuses.length} fuse{row.fuses.length !== 1 ? 's' : ''} · {kw.toFixed(1)} kW
                    {overloaded > 0 && (
                      <span className="ml-2 text-status-danger">⚠ {overloaded} overloaded</span>
                    )}
                  </div>
                </div>
                <ChevronRight size={16} className="text-ink-muted flex-shrink-0" />
              </button>
            );
          })}
        </div>
      </>
    );
  }

  if (view.kind === 'fuses') {
    const row = panel?.rows?.find((r) => r.id === view.rowId);
    const fuses = row?.fuses ?? [];
    return (
      <div className="divide-y divide-hairline">
        {fuses.length === 0 && (
          <p className="p-6 text-center text-sm text-ink-muted">No fuses in this row.</p>
        )}
        {fuses.map((fuse) => {
          const load = fuse.amperage
            ? calculateLoad({
                fuseId: fuse.id,
                amperage: fuse.amperage,
                sockets: fuse.sockets,
                junctionBoxes: fuse.junctionBoxes,
                hardwiredDevices: fuse.hardwiredDevices,
              })
            : null;
          const status = load?.status ?? 'safe';
          const pct = load?.loadPercentage ?? 0;
          const isWarn = status !== 'safe';
          return (
            <div key={fuse.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-ink truncate">
                    {fuse.label ?? 'Unnamed'}
                  </span>
                  {isWarn && (
                    <AlertTriangle
                      size={13}
                      className={status === 'danger' ? 'text-status-danger' : 'text-status-warning'}
                      aria-label={status === 'danger' ? 'Overloaded' : 'Warning'}
                    />
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <LoadBar
                    percent={pct}
                    status={fuse.isActive ? status : 'inactive'}
                    aria-label={`${fuse.label ?? 'Fuse'} load ${Math.round(pct)}%`}
                    className="flex-1 max-w-[120px]"
                  />
                  <span className="mono text-xs text-ink-muted">{Math.round(pct)}%</span>
                </div>
              </div>
              <span className="text-xs text-ink-muted mono flex-shrink-0">
                {fuse.amperage ? `${fuse.amperage}A` : '—'}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  return null;
}

export function PhoneList() {
  const { data: panels = [] } = usePanels();
  const [view, setView] = useState<View>({ kind: 'panels' });

  const goBack = () => {
    if (view.kind === 'fuses') setView({ kind: 'rows', panelId: view.panelId });
    else if (view.kind === 'rows') setView({ kind: 'panels' });
  };

  const title =
    view.kind === 'panels'
      ? 'Panels'
      : view.kind === 'rows'
        ? (panels.find((p) => p.id === view.panelId)?.name ?? 'Rows')
        : (() => {
            // find row label from panels list — fallback to 'Fuses'
            return 'Fuses';
          })();

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-4 py-3 bg-slate-chrome-900 text-white">
        {view.kind !== 'panels' ? (
          <button
            type="button"
            onClick={goBack}
            className="p-1 rounded hover:bg-slate-chrome-800"
            aria-label="Back"
          >
            <ArrowLeft size={20} />
          </button>
        ) : (
          <Zap size={18} className="stroke-white flex-shrink-0" />
        )}
        <span className="text-base font-medium flex-1 truncate">{title}</span>
      </header>

      {/* List content */}
      <main className="flex-1 overflow-auto">
        {view.kind === 'panels' && (
          <div className="divide-y divide-hairline">
            {panels.length === 0 && (
              <p className="p-6 text-center text-sm text-ink-muted">No panels yet.</p>
            )}
            {panels.map((panel) => (
              <button
                key={panel.id}
                type="button"
                onClick={() => setView({ kind: 'rows', panelId: panel.id })}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-raised text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink truncate">{panel.name}</div>
                  {panel.location && (
                    <div className="text-xs text-ink-muted truncate">{panel.location}</div>
                  )}
                </div>
                <ChevronRight size={16} className="text-ink-muted flex-shrink-0" />
              </button>
            ))}
          </div>
        )}

        {(view.kind === 'rows' || view.kind === 'fuses') && (
          <PanelDrilldown view={view} setView={setView} />
        )}
      </main>

      {/* Footer note */}
      <footer className="px-4 py-3 border-t border-hairline bg-surface">
        <p className="text-xs text-ink-muted text-center">
          Open on a larger screen to edit.
        </p>
      </footer>
    </div>
  );
}
