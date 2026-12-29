import { describe, it, expect } from 'vitest';
import { NORWEGIAN_HOUSEHOLD_TEMPLATE, BLANK_TEMPLATE } from '../constants/templates.js';
import { expandTemplate } from './seed-template.js';

describe('expandTemplate', () => {
  it('BLANK yields zero rows, zero fuses', () => {
    const p = expandTemplate(BLANK_TEMPLATE);
    expect(p.rows).toHaveLength(0);
    expect(p.fuses).toHaveLength(0);
  });

  it('Norwegian household yields 12 rows and ≥ 14 typical fuses', () => {
    const p = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    expect(p.rows).toHaveLength(12);
    expect(p.fuses.length).toBeGreaterThanOrEqual(14);
  });

  it('Norwegian fuses sit in valid rows (position within template)', () => {
    const p = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    for (const fuse of p.fuses) {
      expect(p.rows.some(r => r.position === fuse.rowPosition)).toBe(true);
      expect(fuse.slotNumber).toBeGreaterThanOrEqual(1);
      expect(fuse.poles).toBeGreaterThanOrEqual(1);
    }
  });

  it('applies main breaker defaults', () => {
    const p = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    expect(p.mainBreakerAmperage).toBe(63);
    expect(p.mainBreakerPoles).toBe(3);
  });

  it('has no overlapping slots across the whole panel', () => {
    const { fuses } = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    const taken = fuses.flatMap(f => Array.from({ length: f.poles }, (_, i) => f.slotNumber + i));
    expect(new Set(taken).size).toBe(taken.length);
  });
});
