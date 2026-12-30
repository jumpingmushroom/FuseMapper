import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import clsx from 'clsx';

export interface PickItem {
  id: string;
  label: string;
  detail?: string;
  /** Items sharing a group must be adjacent; a heading is shown above the first. */
  group?: string;
}

interface PickListProps<T extends PickItem> {
  /** Accessible name and placeholder of the filter field. */
  label: string;
  search: (query: string) => T[];
  onPick: (item: T) => void;
  emptyText: (query: string) => string;
}

/** Filter field with a list under it: type to filter, arrows to move, Enter to choose. */
export function PickList<T extends PickItem>({ label, search, onPick, emptyText }: PickListProps<T>) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const items = search(query);
  const active = Math.min(activeIndex, items.length - 1);
  const optionId = (index: number) => `${id}-${index}`;

  useEffect(() => {
    // Deferred so Modal first records which element to give focus back to.
    const timer = setTimeout(() => inputRef.current?.focus());
    return () => clearTimeout(timer);
  }, []);

  const highlight = (index: number) => {
    setActiveIndex(index);
    document.getElementById(optionId(index))?.scrollIntoView?.({ block: 'nearest' });
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (items.length === 0 || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') highlight((active + 1) % items.length);
    else if (e.key === 'ArrowUp') highlight((active - 1 + items.length) % items.length);
    else if (e.key === 'Enter') onPick(items[active]);
    else return;
    e.preventDefault();
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={inputRef}
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={items.length > 0}
        aria-controls={items.length > 0 ? id : undefined}
        aria-activedescendant={items.length > 0 ? optionId(active) : undefined}
        autoComplete="off"
        className="input text-sm"
        placeholder={`${label}…`}
        value={query}
        onChange={e => { setQuery(e.target.value); setActiveIndex(0); }}
        onKeyDown={handleKeyDown}
      />
      <div className="h-72 overflow-y-auto">
        {items.length === 0 ? (
          <p role="status" className="text-sm text-ink-muted py-4 text-center">{emptyText(query)}</p>
        ) : (
          <div id={id} role="listbox" aria-label={label}>
            {items.map((item, i) => (
              <Fragment key={item.id}>
                {item.group && item.group !== items[i - 1]?.group && (
                  <p aria-hidden className="text-xs font-medium text-ink-muted uppercase tracking-wide mt-2 mb-1">
                    {item.group}
                  </p>
                )}
                <div
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  className={clsx(
                    'flex items-center gap-3 px-3 py-2 rounded cursor-pointer',
                    i === active && 'bg-blue-100',
                  )}
                  onMouseMove={() => setActiveIndex(i)}
                  onMouseDown={e => e.preventDefault()} // keep focus in the field
                  onClick={() => onPick(item)}
                >
                  <span className="text-sm font-medium text-ink">{item.label}</span>
                  {item.detail && <span className="text-xs text-ink-muted ml-auto text-right">{item.detail}</span>}
                </div>
              </Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
