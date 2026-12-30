import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { DEVICE_PRESETS, DEVICE_CATEGORIES } from '@fusemapper/shared';
import type { DevicePreset, FuseWithSockets, PanelWithRows, RowWithFuses } from '@fusemapper/shared';
import { breakerName } from './jumpSearch';
import { PickList } from './PickList';

export interface InsertFlowResult {
  preset: DevicePreset;
  fuseId: string;
  breakerName: string;
  rowId: string;
}

interface InsertFlowProps {
  panel: PanelWithRows;
  onComplete: (result: InsertFlowResult) => void;
  onCancel: () => void;
}

const STEPS = ['Device', 'Row', 'Breaker'];

const PRESET_ITEMS = DEVICE_CATEGORIES.flatMap(cat =>
  DEVICE_PRESETS.filter(p => p.category === cat.value).map((preset, i) => ({
    id: `${cat.value}-${i}`,
    label: preset.name,
    detail: `${preset.estimatedWattage}W`,
    group: cat.label,
    preset,
  })),
);

const rowName = (row: RowWithFuses) => row.label || `Row ${row.position + 1}`;

// Surge protectors don't feed devices; drag and drop refuses them too.
const feedingBreakers = (row: RowWithFuses): FuseWithSockets[] => row.fuses.filter(f => f.type !== 'SPD');

function StepList({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 text-xs text-ink-muted">
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === current ? 'step' : undefined} className="flex items-center gap-2">
          {i > 0 && <ChevronRight size={12} aria-hidden />}
          <span className={i === current ? 'text-ink font-medium' : ''}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function InsertFlow({ panel, onComplete, onCancel }: InsertFlowProps) {
  const [preset, setPreset] = useState<DevicePreset | null>(null);
  const [row, setRow] = useState<RowWithFuses | null>(null);

  const includes = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase());

  if (!preset) {
    return (
      <div className="flex flex-col gap-3">
        <StepList current={0} />
        <PickList
          key="device"
          label="Search devices"
          search={q => PRESET_ITEMS.filter(i => includes(i.label, q) || includes(i.preset.category, q))}
          onPick={item => setPreset(item.preset)}
          emptyText={q => `No devices match "${q}"`}
        />
        <button type="button" className="btn-ghost btn-sm self-start" onClick={onCancel}>Cancel</button>
      </div>
    );
  }

  if (!row) {
    return (
      <div className="flex flex-col gap-3">
        <StepList current={1} />
        <p className="text-sm text-ink font-medium">Adding: {preset.name}</p>
        <PickList
          key="row"
          label="Search rows"
          search={q => panel.rows.filter(r => includes(rowName(r), q)).map(r => {
            const count = feedingBreakers(r).length;
            return { id: r.id, label: rowName(r), detail: `${count} breaker${count !== 1 ? 's' : ''}`, row: r };
          })}
          onPick={item => setRow(item.row)}
          emptyText={q => (q ? `No rows match "${q}"` : 'No rows in this panel.')}
        />
        <button type="button" className="btn-ghost btn-sm self-start" onClick={() => setPreset(null)}>Back</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <StepList current={2} />
      <p className="text-sm text-ink font-medium">{preset.name} → {rowName(row)}</p>
      <PickList
        key="breaker"
        label="Search breakers"
        search={q => feedingBreakers(row).filter(f => includes(breakerName(f), q)).map(f => ({
          id: f.id,
          label: breakerName(f),
          detail: f.amperage ? `${f.amperage}A` : undefined,
        }))}
        onPick={item => onComplete({ preset, fuseId: item.id, breakerName: item.label, rowId: row.id })}
        emptyText={q => (q ? `No breakers match "${q}"` : 'No breakers in this row can feed a device.')}
      />
      <button type="button" className="btn-ghost btn-sm self-start" onClick={() => setRow(null)}>Back</button>
    </div>
  );
}
