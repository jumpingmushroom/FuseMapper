import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { DEVICE_PRESETS, DEVICE_CATEGORIES } from '@fusemapper/shared';
import type { DevicePreset, PanelWithRows, RowWithFuses, FuseWithSockets } from '@fusemapper/shared';

export interface InsertFlowResult {
  preset: DevicePreset;
  fuseId: string;
}

interface InsertFlowProps {
  /** The currently open panel's full data, or null if none open. */
  panel: PanelWithRows | null;
  onComplete: (result: InsertFlowResult) => void;
  onCancel?: () => void;
}

type Step = 'device' | 'row' | 'fuse';

function StepList({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2 mb-4 text-xs text-ink-muted">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          {i > 0 && <ChevronRight size={12} />}
          <span className={i === current ? 'text-ink font-medium' : ''}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function InsertFlow({ panel, onComplete, onCancel }: InsertFlowProps) {
  const [step, setStep] = useState<Step>('device');
  const [selectedPreset, setSelectedPreset] = useState<DevicePreset | null>(null);
  const [selectedRow, setSelectedRow] = useState<RowWithFuses | null>(null);
  const [query, setQuery] = useState('');

  const steps = ['Device', 'Row', 'Circuit'];
  const stepIndex = step === 'device' ? 0 : step === 'row' ? 1 : 2;

  // --- Step 1: device search ---
  if (step === 'device') {
    const q = query.toLowerCase();
    const filtered = DEVICE_PRESETS.filter(
      p => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    );
    const byCategory = DEVICE_CATEGORIES.map(cat => ({
      ...cat,
      presets: filtered.filter(p => p.category === cat.value),
    })).filter(c => c.presets.length > 0);

    return (
      <div className="flex flex-col gap-3">
        <StepList steps={steps} current={stepIndex} />
        <input
          autoFocus
          className="input text-sm"
          placeholder="Search devices…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <div className="flex flex-col gap-3 max-h-64 overflow-y-auto pr-1">
          {byCategory.map(cat => (
            <div key={cat.value}>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wide mb-1">{cat.label}</p>
              <div className="flex flex-col gap-0.5">
                {cat.presets.map((preset, i) => (
                  <button
                    key={`${preset.name}-${i}`}
                    type="button"
                    className="flex items-center gap-3 px-3 py-2 rounded text-left hover:bg-surface-hover focus-ring"
                    onClick={() => { setSelectedPreset(preset); setStep('row'); }}
                  >
                    <span className="text-sm font-medium text-ink">{preset.name}</span>
                    <span className="text-xs text-ink-muted ml-auto">{preset.estimatedWattage}W</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {byCategory.length === 0 && (
            <p className="text-sm text-ink-muted py-4 text-center">No devices match "{query}"</p>
          )}
        </div>
        {onCancel && (
          <button type="button" className="btn-ghost btn-sm self-start mt-1" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    );
  }

  // --- Step 2: row selection ---
  if (step === 'row') {
    if (!panel) {
      return (
        <div className="flex flex-col gap-3">
          <StepList steps={steps} current={stepIndex} />
          <p className="text-sm text-ink-muted py-4 text-center">Open a panel to select a row.</p>
          <button type="button" className="btn-ghost btn-sm self-start" onClick={() => setStep('device')}>
            Back
          </button>
        </div>
      );
    }
    const rows = panel.rows ?? [];
    return (
      <div className="flex flex-col gap-3">
        <StepList steps={steps} current={stepIndex} />
        <p className="text-sm text-ink font-medium">Adding: {selectedPreset?.name}</p>
        <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">
          {rows.map(row => (
            <button
              key={row.id}
              type="button"
              className="flex items-center gap-3 px-3 py-2 rounded text-left hover:bg-surface-hover focus-ring"
              onClick={() => { setSelectedRow(row as RowWithFuses); setStep('fuse'); }}
            >
              <span className="text-sm text-ink">{row.label || `Row ${row.position + 1}`}</span>
              <span className="text-xs text-ink-muted ml-auto">{(row as RowWithFuses).fuses?.length ?? 0} circuits</span>
            </button>
          ))}
          {rows.length === 0 && (
            <p className="text-sm text-ink-muted py-4 text-center">No rows in this panel.</p>
          )}
        </div>
        <button type="button" className="btn-ghost btn-sm self-start" onClick={() => setStep('device')}>
          Back
        </button>
      </div>
    );
  }

  // --- Step 3: fuse selection ---
  const fuses = (selectedRow?.fuses ?? []) as FuseWithSockets[];
  return (
    <div className="flex flex-col gap-3">
      <StepList steps={steps} current={stepIndex} />
      <p className="text-sm text-ink font-medium">
        {selectedPreset?.name} → {selectedRow?.label || `Row ${(selectedRow?.position ?? 0) + 1}`}
      </p>
      <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">
        {fuses.map(fuse => (
          <button
            key={fuse.id}
            type="button"
            className="flex items-center gap-3 px-3 py-2 rounded text-left hover:bg-surface-hover focus-ring"
            onClick={() => onComplete({ preset: selectedPreset!, fuseId: fuse.id })}
          >
            <span className="text-sm text-ink">{fuse.label || `Circuit ${fuse.slotNumber ?? ''}`}</span>
            {fuse.amperage && <span className="text-xs text-ink-muted ml-auto">{fuse.amperage}A</span>}
          </button>
        ))}
        {fuses.length === 0 && (
          <p className="text-sm text-ink-muted py-4 text-center">No circuits in this row.</p>
        )}
      </div>
      <button type="button" className="btn-ghost btn-sm self-start" onClick={() => setStep('row')}>
        Back
      </button>
    </div>
  );
}
