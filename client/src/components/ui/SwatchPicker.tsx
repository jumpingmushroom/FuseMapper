import { useId } from 'react';
import { ROOM_SWATCHES } from '@fusemapper/shared';
import clsx from 'clsx';

interface SwatchPickerProps {
  value: string;
  onChange: (swatch: string) => void;
}

export function SwatchPicker({ value, onChange }: SwatchPickerProps) {
  // Unique per picker: radios sharing a name act as one group across the page.
  const groupName = useId();
  return (
    <fieldset className="grid grid-cols-6 gap-2">
      <legend className="sr-only">Room color</legend>
      {ROOM_SWATCHES.map(swatch => (
        <label key={swatch} className="relative cursor-pointer focus-within:ring-2 focus-within:ring-rail-mcb rounded">
          <input
            type="radio"
            name={groupName}
            value={swatch}
            aria-label={swatch}
            checked={value.toUpperCase() === swatch}
            onChange={() => onChange(swatch)}
            className="sr-only"
          />
          <span
            style={{ backgroundColor: swatch }}
            className={clsx(
              'block w-8 h-8 rounded',
              value.toUpperCase() === swatch && 'ring-2 ring-offset-2 ring-ink',
            )}
          />
        </label>
      ))}
    </fieldset>
  );
}
