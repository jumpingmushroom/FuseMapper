import { useState, useEffect, useRef } from 'react';
import type { Fuse, FuseType, CurveType, SpdClass, CreateFuseInput } from '@fusemapper/shared';
import { FUSE_TYPES, CURVE_TYPES, COMMON_AMPERAGES, DEFAULT_FUSE_VALUES, SPD_VOLTAGE_RATINGS, SPD_SURGE_CURRENT_RATINGS, SPD_CLASSES, usedSlots, rowStartSlot, findSlotConflict, nextFreeSlot } from '@fusemapper/shared';
import { Modal, Input, Select } from '@/components/ui';
import { usePanel } from '@/hooks';
import { EntityActions } from './EntityActions';

export type FuseFormData = Omit<CreateFuseInput, 'panelId'>;

interface FuseModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: FuseFormData) => Promise<void>;
  onDelete?: () => Promise<void>;
  loading?: boolean;
  deleteLoading?: boolean;
  fuse?: Fuse;
  panelId: string;
  /** Create mode only: preselect this row (and slot). */
  initialRowId?: string;
  initialSlot?: number;
}

export function FuseModal({
  open,
  onClose,
  onSubmit,
  onDelete,
  loading,
  deleteLoading,
  fuse,
  panelId,
  initialRowId,
  initialSlot,
}: FuseModalProps) {
  const { data: panel } = usePanel(panelId);
  const slotRef = useRef<HTMLInputElement>(null);
  const [slotTouched, setSlotTouched] = useState(false);
  const [formData, setFormData] = useState({
    label: '',
    rowId: undefined as string | undefined,
    slotNumber: undefined as number | undefined,
    type: DEFAULT_FUSE_VALUES.type as FuseType,
    amperage: DEFAULT_FUSE_VALUES.amperage,
    curveType: DEFAULT_FUSE_VALUES.curveType as CurveType,
    poles: DEFAULT_FUSE_VALUES.poles,
    manufacturer: '',
    model: '',
    isActive: DEFAULT_FUSE_VALUES.isActive,
    notes: '',
    deviceUrl: '',
    // SPD-specific fields
    spdVoltageRating: undefined as number | undefined,
    spdSurgeCurrentRating: undefined as number | undefined,
    spdClass: null as SpdClass,
    // NEK 400:2022 § 514.5.1 fields
    cableCrossSection: '',
    circuitLength: undefined as number | undefined,
  });

  useEffect(() => {
    setSlotTouched(false);
    if (fuse) {
      setFormData({
        label: fuse.label || '',
        rowId: fuse.rowId ?? undefined,
        slotNumber: fuse.slotNumber ?? undefined,
        type: fuse.type as FuseType,
        amperage: fuse.amperage || DEFAULT_FUSE_VALUES.amperage,
        curveType: fuse.curveType as CurveType,
        poles: fuse.poles,
        manufacturer: fuse.manufacturer || '',
        model: fuse.model || '',
        isActive: fuse.isActive,
        notes: fuse.notes || '',
        deviceUrl: fuse.deviceUrl || '',
        // SPD-specific fields
        spdVoltageRating: fuse.spdVoltageRating ?? undefined,
        spdSurgeCurrentRating: fuse.spdSurgeCurrentRating ?? undefined,
        spdClass: fuse.spdClass as SpdClass,
        // NEK 400:2022 § 514.5.1 fields
        cableCrossSection: fuse.cableCrossSection || '',
        circuitLength: fuse.circuitLength ?? undefined,
      });
    } else {
      setFormData({
        label: '',
        rowId: initialRowId,
        slotNumber: undefined,
        type: DEFAULT_FUSE_VALUES.type as FuseType,
        amperage: DEFAULT_FUSE_VALUES.amperage,
        curveType: DEFAULT_FUSE_VALUES.curveType as CurveType,
        poles: DEFAULT_FUSE_VALUES.poles,
        manufacturer: '',
        model: '',
        isActive: DEFAULT_FUSE_VALUES.isActive,
        notes: '',
        deviceUrl: '',
        // SPD-specific fields
        spdVoltageRating: undefined,
        spdSurgeCurrentRating: undefined,
        spdClass: null,
        // NEK 400:2022 § 514.5.1 fields
        cableCrossSection: '',
        circuitLength: undefined,
      });
    }
  }, [fuse, open, initialRowId]);

  const rows = panel?.rows ?? [];
  const panelFuses = panel?.fuses ?? [];
  const { poles } = formData;
  const rangeText = (start: number, count: number) =>
    count === 1 ? `slot ${start}` : `slots ${start}–${start + count - 1}`;

  const row = rows.find((r) => r.id === formData.rowId);
  const rowStart = row ? rowStartSlot(rows, row.id) : 1;
  const rowEnd = rowStart + (row?.maxFuses ?? 0);

  // Until the slot is edited by hand, a new breaker follows the chosen row and poles.
  const suggestSlot = () => {
    if (!row) return undefined;
    const fromClicked = initialSlot && row.id === initialRowId
      ? nextFreeSlot(panelFuses, initialSlot, rowEnd - initialSlot, poles)
      : null;
    return fromClicked ?? nextFreeSlot(panelFuses, rowStart, row.maxFuses, poles) ?? undefined;
  };
  const autoSlot = !fuse && !slotTouched;
  const slotNumber = autoSlot ? suggestSlot() : formData.slotNumber;

  const conflict = slotNumber ? findSlotConflict(panelFuses, slotNumber, poles, fuse?.id) : undefined;
  const slotError = conflict
    ? `Overlaps "${conflict.label || 'Unnamed'}" in ${rangeText(conflict.slotNumber!, conflict.poles)}.`
    : undefined;
  // Existing overlaps in old data must not stop unrelated edits.
  const slotChanged = !fuse || slotNumber !== (fuse.slotNumber ?? undefined) || poles !== fuse.poles;

  let slotHint: string | undefined;
  if (row) {
    const range = rangeText(rowStart, row.maxFuses);
    if (slotNumber && (slotNumber < rowStart || slotNumber + poles > rowEnd)) {
      slotHint = `Outside this row, which holds ${range}.`;
    } else if (autoSlot && !slotNumber) {
      slotHint = `This row holds ${range}, but has no ${poles}-slot gap left.`;
    } else {
      slotHint = `This row holds ${range}.`;
    }
  }

  const hasDetails = !!fuse && !!(
    fuse.manufacturer || fuse.model || fuse.cableCrossSection ||
    fuse.circuitLength != null || fuse.deviceUrl || fuse.notes
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (conflict && slotChanged) {
      slotRef.current?.focus();
      return;
    }
    const isSpd = formData.type === 'SPD';
    onSubmit({
      // Send null (not undefined) for cleared text fields so the PATCH actually
      // clears them instead of dropping the key and keeping the old value.
      label: formData.label || null,
      rowId: formData.rowId,
      slotNumber,
      type: formData.type,
      amperage: isSpd ? undefined : formData.amperage,
      curveType: isSpd ? null : formData.curveType,
      poles,
      manufacturer: formData.manufacturer || null,
      model: formData.model || null,
      isActive: formData.isActive,
      notes: formData.notes || null,
      deviceUrl: formData.deviceUrl || null,
      // SPD-specific fields
      spdVoltageRating: isSpd ? formData.spdVoltageRating : undefined,
      spdSurgeCurrentRating: isSpd ? formData.spdSurgeCurrentRating : undefined,
      spdClass: isSpd ? formData.spdClass : null,
      // NEK 400:2022 § 514.5.1 fields
      cableCrossSection: formData.cableCrossSection || null,
      circuitLength: formData.circuitLength,
    }).catch(() => {}); // Modal shows the error
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={fuse ? 'Edit Breaker' : 'Add Breaker'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Label"
          placeholder="Kitchen Lights, Bathroom RCBO, etc."
          value={formData.label}
          onChange={(e) => setFormData({ ...formData, label: e.target.value })}
          required={!fuse}
          maxLength={100}
        />

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Row"
            value={formData.rowId ?? ''}
            onChange={(e) => setFormData({ ...formData, rowId: e.target.value || undefined })}
            options={[
              { value: '', label: 'Unassigned' },
              ...rows.map((r) => {
                const used = usedSlots(r.fuses ?? []);
                const isFull = r.id !== fuse?.rowId && used + poles > r.maxFuses;
                return {
                  value: r.id,
                  label: `${r.label || `Row ${r.position + 1}`} (${used}/${r.maxFuses} slots)${isFull ? ' - no room' : ''}`,
                  disabled: isFull,
                };
              }),
            ]}
          />
          <Input
            ref={slotRef}
            label="Slot Number"
            type="number"
            placeholder="1-999"
            min="1"
            max="999"
            value={slotNumber ?? ''}
            onChange={(e) => {
              setSlotTouched(true);
              setFormData({ ...formData, slotNumber: e.target.value ? parseInt(e.target.value) : undefined });
            }}
            error={slotError}
            helperText={slotHint}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Type"
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value as FuseType })}
            options={FUSE_TYPES.map((t) => ({ value: t.value, label: `${t.label} - ${t.description}` }))}
          />

          {formData.type === 'SPD' ? (
            <Select
              label="Voltage Rating"
              value={formData.spdVoltageRating ?? ''}
              onChange={(e) => setFormData({ ...formData, spdVoltageRating: e.target.value ? parseInt(e.target.value) : undefined })}
              options={[
                { value: '', label: 'Select voltage' },
                ...SPD_VOLTAGE_RATINGS.map((v) => ({ value: v, label: `${v}V` })),
              ]}
            />
          ) : (
            <Select
              label="Amperage"
              value={formData.amperage}
              onChange={(e) => setFormData({ ...formData, amperage: parseInt(e.target.value) })}
              options={COMMON_AMPERAGES.map((a) => ({ value: a, label: `${a}A` }))}
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Poles"
            value={poles}
            onChange={(e) => setFormData({ ...formData, poles: parseInt(e.target.value) })}
            options={[1, 2, 3, 4].map((p) => ({ value: p, label: `${p}-pole` }))}
          />
          {formData.type === 'SPD' ? (
            <>
              <Select
                label="Surge Current Rating"
                value={formData.spdSurgeCurrentRating ?? ''}
                onChange={(e) => setFormData({ ...formData, spdSurgeCurrentRating: e.target.value ? parseInt(e.target.value) : undefined })}
                options={[
                  { value: '', label: 'Select rating' },
                  ...SPD_SURGE_CURRENT_RATINGS.map((r) => ({ value: r, label: `${r}kA` })),
                ]}
              />
              <Select
                label="SPD Class"
                value={formData.spdClass || ''}
                onChange={(e) => setFormData({ ...formData, spdClass: e.target.value as SpdClass || null })}
                options={[
                  { value: '', label: 'Select class' },
                  ...SPD_CLASSES.map((c) => ({ value: c.value, label: `${c.label} - ${c.description}` })),
                ]}
              />
            </>
          ) : (
            <Select
              label="Curve Type"
              value={formData.curveType || ''}
              onChange={(e) => setFormData({ ...formData, curveType: e.target.value as CurveType || null })}
              options={[
                { value: '', label: 'None' },
                ...CURVE_TYPES.map((c) => ({ value: c.value || '', label: `${c.label} - ${c.description}` })),
              ]}
            />
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isActive"
            checked={formData.isActive}
            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
            className="rounded border-gray-300"
          />
          <label htmlFor="isActive" className="text-sm text-gray-700">
            Breaker is active/on
          </label>
        </div>

        <details
          open={hasDetails}
          // A closed section would hide an invalid field and block saving with no explanation.
          onInvalidCapture={(e) => { e.currentTarget.open = true; }}
        >
          <summary className="cursor-pointer rounded text-sm font-medium text-gray-700 focus-ring">More details</summary>
          <div className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Manufacturer"
                placeholder="ABB, Schneider, etc."
                value={formData.manufacturer}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
              />
              <Input
                label="Model"
                placeholder="S201-C16, etc."
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              />
            </div>

            <div className="border-t border-gray-200 pt-4">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Cable Specifications (NEK 400 § 514.5.1)</h3>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Cable Cross-Section"
                  placeholder="3x1.5mm², 5x2.5mm², etc."
                  value={formData.cableCrossSection}
                  onChange={(e) => setFormData({ ...formData, cableCrossSection: e.target.value })}
                />
                <Input
                  label="Circuit Length (meters)"
                  type="number"
                  placeholder="0-9999"
                  min="0"
                  max="9999"
                  value={formData.circuitLength ?? ''}
                  onChange={(e) => setFormData({ ...formData, circuitLength: e.target.value ? parseInt(e.target.value) : undefined })}
                />
              </div>
            </div>

            <Input
              label="Device URL"
              placeholder="https://example.com/product"
              type="url"
              value={formData.deviceUrl}
              onChange={(e) => setFormData({ ...formData, deviceUrl: e.target.value })}
            />

            <div>
              <label htmlFor="fuse-notes" className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
              <textarea
                id="fuse-notes"
                className="input min-h-[80px]"
                placeholder="Any additional notes..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
          </div>
        </details>

        <EntityActions
          onClose={onClose}
          onDelete={fuse && onDelete}
          deleteLoading={deleteLoading}
          loading={loading}
          submitLabel={fuse ? 'Save' : 'Add Breaker'}
        />
      </form>
    </Modal>
  );
}
